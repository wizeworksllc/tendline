// VISIT-18 (D-91): who works with a Regional Center or community partner.
//
// The Owner or Operations assigns a person to a place. Being on a client's team
// never does. A person's own list holds the places they are assigned to, and
// the places of the clients they are on now: on the team, or their BCBA. When
// either ends, so does the reason. A visit in the last 30 days is not one: it
// keeps the client's record open for a late note (0031), not their place here.
//
// At a place the person sees their own clients in full, and everyone else there
// by initials only (CLIENT-01). Those initials are read outside the person's
// client scope, once the place is known to be on their list, and nothing else
// about those clients is read.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import { auditEvents, clients, customers, facilities, facilitySessions, placeAssignments, regionalCenters, staff, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { PLACE_KINDS, PLACE_OTHERS_SHOWN, type MyCenter, type MyCenterRow, type MyPartner, type MyPartnerRow, type MyPlaces, type PlaceClients, type PlaceKind, type PlaceStaffList } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { photosOf } from "./photos.ts";
import { sessionsWhere } from "./facility-sessions.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { Invalid, parsePlaceAssignment } from "./parse.ts";
import { dayStart, local, split, viewerToday } from "./time.ts";
import { rowsQuery, summaryOut } from "./visits.ts";

const NO_PLACE = "No place with that ID";
const NOT_MINE = "No place of yours with that ID";
const NO_ASSIGNMENT = "No current assignment with that ID";
/** How many of the person's next visits and sessions a partner's page shows. */
const AHEAD_SHOWN = 5;

const COLUMN = { center: placeAssignments.regionalCenterId, facility: placeAssignments.facilityId, customer: placeAssignments.customerId } as const;
const KEY = { center: "regionalCenterId", facility: "facilityId", customer: "customerId" } as const;

async function placeOf(tx: Tx, kind: PlaceKind, id: string): Promise<{ active: boolean } | null> {
  const table = { center: regionalCenters, facility: facilities, customer: customers }[kind];
  const [row] = await tx.select({ active: table.active }).from(table).where(eq(table.id, id));
  return row ?? null;
}

async function peopleAt(tx: Tx, kind: PlaceKind, id: string): Promise<PlaceStaffList> {
  const everyone = await tx
    .select({ id: staff.id, name: staff.name, title: staff.title })
    .from(staff)
    .where(eq(staff.active, true))
    .orderBy(asc(staff.name));
  const rows = await tx
    .select({ id: placeAssignments.id, staffId: placeAssignments.staffId, since: placeAssignments.startedOn })
    .from(placeAssignments)
    .where(and(eq(COLUMN[kind], id), isNull(placeAssignments.endedOn)));
  const at = new Map(rows.map((r) => [r.staffId, r]));
  return {
    items: everyone.flatMap((p) => (at.has(p.id) ? [{ id: at.get(p.id)!.id, staff: p, since: at.get(p.id)!.since }] : [])),
    choices: everyone.filter((p) => !at.has(p.id)),
  };
}

/** The clients a person is on now: their BCBA, or a place on the team that has not ended. Never a past visit. */
export const onNow = (me: string): SQL => sql`${clients.status} <> 'discharged' and (${clients.bcbaId} = ${me} or exists (
  select 1 from app.client_team t where t.client_id = ${clients.id} and t.staff_id = ${me}
    and (t.ended_on is null or t.ended_on > current_date)))`;

export async function myPlaces(tx: Tx, me: string): Promise<MyPlaces> {
  const assigned = await tx
    .select({ center: placeAssignments.regionalCenterId, facility: placeAssignments.facilityId, customer: placeAssignments.customerId })
    .from(placeAssignments)
    .where(and(eq(placeAssignments.staffId, me), isNull(placeAssignments.endedOn)));
  const own = await tx.select({ center: clients.regionalCenterId, facility: clients.facilityId }).from(clients).where(onNow(me));
  const given = new Set(assigned.map((a) => (a.center ?? a.facility ?? a.customer)!));
  const count = (key: "center" | "facility", id: string) => own.filter((c) => c[key] === id).length;

  const centerIds = [...new Set([...assigned.flatMap((a) => a.center ?? []), ...own.flatMap((c) => c.center ?? [])])];
  const facilityIds = [...new Set([...assigned.flatMap((a) => a.facility ?? []), ...own.flatMap((c) => c.facility ?? [])])];
  const customerIds = assigned.flatMap((a) => a.customer ?? []);
  const centers = centerIds.length
    ? await tx
        .select({ id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName, counties: regionalCenters.counties })
        .from(regionalCenters)
        .where(and(inArray(regionalCenters.id, centerIds), eq(regionalCenters.active, true)))
    : [];
  const places = facilityIds.length
    ? await tx
        .select({ id: facilities.id, name: facilities.name, type: facilities.type, customerId: facilities.customerId, city: facilities.city, phone: facilities.phone })
        .from(facilities)
        .where(and(inArray(facilities.id, facilityIds), eq(facilities.active, true)))
    : [];
  const billed = customerIds.length
    ? await tx
        .select({ id: customers.id, name: customers.name, city: customers.city, phone: customers.phone })
        .from(customers)
        .where(and(inArray(customers.id, customerIds), eq(customers.active, true)))
    : [];
  // PLAT-12, D-131: a facility's photo for its row; a customer billed directly has none.
  const photos = await photosOf(tx, "facilityId", places.map((p) => p.id));
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  return {
    centers: centers.map((c): MyCenterRow => ({ ...c, assigned: given.has(c.id), mine: count("center", c.id) })).sort(byName),
    partners: [
      ...places.map(({ customerId, ...p }): MyPartnerRow => ({ ...p, photoId: photos.get(p.id) ?? null, privatePay: customerId !== null, assigned: given.has(p.id), mine: count("facility", p.id) })),
      ...billed.map((c): MyPartnerRow => ({ ...c, photoId: null, type: null, privatePay: true, assigned: true, mine: 0 })),
    ].sort(byName),
  };
}

export function placeRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /** The person's own clients at a place, then everyone else there by initials. */
  async function clientsAt(c: Context<Env>, tx: Tx, me: string, where: SQL): Promise<PlaceClients> {
    const mine = await tx
      .select({
        id: clients.id,
        firstName: clients.firstName,
        lastName: clients.lastName,
        city: clients.city,
        last: sql<string | null>`(select ${local(sql`max(v.scheduled_start)`)} from ${visits} v
          where v.client_id = clients.id and v.staff_id = ${me} and v.check_in_at is not null)`,
        // clients.id in plain SQL: in a one-table select Drizzle writes the column alone, and "id" here would be the visit's.
        next: sql<string | null>`(select ${local(sql`min(v.scheduled_start)`)} from ${visits} v
          where v.client_id = clients.id and v.staff_id = ${me} and v.status = 'scheduled' and v.scheduled_end >= now())`,
      })
      .from(clients)
      .where(and(where, onNow(me)))
      .orderBy(asc(clients.lastName), asc(clients.firstName));
    const ids = new Set(mine.map((x) => x.id));
    // Outside the person's client scope on purpose: initials, and nothing else.
    const all = await withTenant(db, { tenantId: c.var.tenantId }, (wide) =>
      wide
        .select({ id: clients.id, initials: sql<string>`left(${clients.firstName}, 1) || '.' || left(${clients.lastName}, 1) || '.'` })
        .from(clients)
        .where(and(where, eq(clients.status, "active"))),
    );
    const others = all.filter((x) => !ids.has(x.id)).map((x) => x.initials).sort((a, b) => a.localeCompare(b));
    return { mine: mine.map(({ last, next, ...x }) => ({ ...x, lastVisit: split(last), nextVisit: split(next) })), others: others.slice(0, PLACE_OTHERS_SHOWN), othersTotal: others.length };
  }
  const todayOf = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`))[0]!.d;

  // The office: who is assigned to one place, adding a person and ending it. Owner and Operations (access.ts).
  r.get("/place-assignments", async (c) => {
    const kind = PLACE_KINDS.find((k) => k === c.req.query("kind"));
    const id = c.req.query("place") ?? "";
    if (!kind || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_PLACE);
    const body = await inTenant(c, async (tx) => ((await placeOf(tx, kind, id)) ? peopleAt(tx, kind, id) : null));
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_PLACE);
  });

  r.post("/place-assignments", async (c) => {
    const { kind, placeId, staffId } = parsePlaceAssignment(await c.req.json().catch(() => null));
    try {
      const body = await inTenant(c, async (tx) => {
        const place = await placeOf(tx, kind, placeId);
        if (!place) return null;
        if (!place.active) throw new Invalid("This place is inactive. Make it active before you assign anyone");
        const [person] = await tx.select({ active: staff.active }).from(staff).where(eq(staff.id, staffId));
        if (!person?.active) throw new Invalid("Choose an active staff member");
        const [made] = await tx
          .insert(placeAssignments)
          .values({ staffId, [KEY[kind]]: placeId, createdBy: c.var.userId })
          .returning({ id: placeAssignments.id });
        await tx.insert(auditEvents).values(audit(c, "create", "place_assignment", made!.id, null, { kind, placeId, staffId }));
        return peopleAt(tx, kind, placeId);
      });
      return body ? c.json(body, 201) : fail(c, 404, "NOT_FOUND", NO_PLACE);
    } catch (e) {
      if (pgCode(e) === "23505") return fail(c, 400, "DUPLICATE", "This person is already assigned here");
      throw e;
    }
  });

  r.post("/place-assignments/:id/end", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_ASSIGNMENT);
    const body = await inTenant(c, async (tx) => {
      const [was] = await tx
        .update(placeAssignments)
        .set({ endedOn: sql`greatest(current_date, ${placeAssignments.startedOn})`, endedBy: c.var.userId })
        .where(and(eq(placeAssignments.id, id), isNull(placeAssignments.endedOn)))
        .returning();
      if (!was) return null;
      await tx.insert(auditEvents).values(audit(c, "update", "place_assignment", id, null, { ended: true, staffId: was.staffId }));
      const kind = PLACE_KINDS.find((k) => was[KEY[k]])!;
      return peopleAt(tx, kind, was[KEY[kind]]!);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_ASSIGNMENT);
  });

  r.get("/me/places", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your places");
    return c.json(await inTenant(c, (tx) => myPlaces(tx, me)));
  });

  r.get("/me/places/centers/:id", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_MINE);
    const body = await inTenant(c, async (tx): Promise<MyCenter | null> => {
      const row = (await myPlaces(tx, me)).centers.find((x) => x.id === id);
      if (!row) return null;
      const [center] = await tx.select({ name: regionalCenters.vendorContactName, phone: regionalCenters.vendorContactPhone }).from(regionalCenters).where(eq(regionalCenters.id, id));
      const here = eq(clients.regionalCenterId, id);
      const coordinators = await tx
        .select({ name: clients.coordinatorName, email: sql<string | null>`min(${clients.coordinatorEmail})`, phone: sql<string | null>`min(${clients.coordinatorPhone})` })
        .from(clients)
        .where(and(here, onNow(me), sql`${clients.coordinatorName} is not null`))
        .groupBy(clients.coordinatorName)
        .orderBy(asc(clients.coordinatorName));
      const people = await clientsAt(c, tx, me, here);
      await tx.insert(auditEvents).values(audit(c, "view", "regional_center", id, null, { screen: "field_center", mine: people.mine.length, others: people.othersTotal }));
      return { ...row, today: await todayOf(tx), contact: center!, coordinators: coordinators.map((x) => ({ ...x, name: x.name! })), clients: people };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_MINE);
  });

  // One partner: a facility, or a customer billed directly. Both kinds of ID are unique, so one address serves them.
  r.get("/me/places/partners/:id", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_MINE);
    const body = await inTenant(c, async (tx): Promise<MyPartner | null> => {
      const row = (await myPlaces(tx, me)).partners.find((x) => x.id === id);
      if (!row) return null;
      const today = await todayOf(tx);
      if (row.type === null) {
        const [k] = await tx.select().from(customers).where(eq(customers.id, id));
        await tx.insert(auditEvents).values(audit(c, "view", "customer", id, null, { screen: "field_partner" }));
        return { ...row, today, addressLine: k!.addressLine, point: null, state: k!.state, zip: k!.zip, contactName: k!.contactName, clients: { mine: [], others: [], othersTotal: 0 }, visits: [], sessions: [] };
      }
      const [f] = await tx
        .select({ addressLine: facilities.addressLine, lat: facilities.addressLat, lng: facilities.addressLng, zip: facilities.zip, contactName: customers.contactName })
        .from(facilities)
        .leftJoin(customers, eq(customers.id, facilities.customerId))
        .where(eq(facilities.id, id));
      const people = await clientsAt(c, tx, me, eq(clients.facilityId, id));
      const next = await rowsQuery(
        tx,
        and(eq(visits.staffId, me), eq(visits.facilityId, id), inArray(visits.status, ["scheduled", "in_progress"]), sql`${visits.scheduledStart} >= ${dayStart(today)}`),
      ).limit(AHEAD_SHOWN);
      const sessions = await sessionsWhere(
        tx,
        and(eq(facilitySessions.staffId, me), eq(facilitySessions.facilityId, id), ne(facilitySessions.status, "cancelled"), ne(facilitySessions.status, "done"), sql`${facilitySessions.scheduledStart} >= ${dayStart(today)}`),
      );
      await tx.insert(auditEvents).values(audit(c, "view", "facility", id, null, { screen: "field_partner", mine: people.mine.length, others: people.othersTotal }));
      return { ...row, today, addressLine: f!.addressLine, point: f!.lat !== null && f!.lng !== null ? { lat: f!.lat, lng: f!.lng } : null, state: null, zip: f!.zip, contactName: f!.contactName, clients: people, visits: next.map(summaryOut), sessions: sessions.slice(0, AHEAD_SHOWN) };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_MINE);
  });

  return r;
}
