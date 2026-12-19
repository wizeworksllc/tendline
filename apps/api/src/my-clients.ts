// The consultant's own clients, for the field app's Clients tab (VISIT-15).
// Minimum necessary: the person, their address and who to call, the crisis
// plan, units left and the visits with this consultant. Contacts without a
// signed release are left out, unless they speak for the client. No birth date and no
// authorization numbers. Row-level security still narrows a consultant to
// their own clients; this list narrows further, to the clients this person
// is on the team of or has a visit with from 30 days ago on, whatever role
// they have. Every read is audited.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { auditEvents, authorizations, clients, clientTeam, facilities, plans, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { PLAN_TYPES, type MyClient, type MyClientList, type MyClientRow, type PlanSectionTemplate, type PlanStep } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { contactsOf, shareableContacts } from "./client-people.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayStart, split, viewerToday, viewerTodayStart } from "./time.ts";
import { rowsQuery, summaryOut } from "./visits.ts";

const NOT_FOUND = "No individual of yours with that ID";
/** How many visits each list on the client screen shows. */
const VISITS_SHOWN = 5;

/** The ids of the clients this person works with: on the team now, or a visit from 30 days ago on. */
async function myClientIds(tx: Tx, me: string): Promise<{ ids: string[]; today: string }> {
  const [today] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
  const team = await tx
    .select({ id: clientTeam.clientId })
    .from(clientTeam)
    .where(and(eq(clientTeam.staffId, me), or(isNull(clientTeam.endedOn), sql`${clientTeam.endedOn} >= ${today!.d}::date`)));
  const seen = await tx
    .selectDistinct({ id: visits.clientId })
    .from(visits)
    .where(and(eq(visits.staffId, me), ne(visits.status, "cancelled"), sql`${visits.scheduledStart} >= ${dayStart(today!.d, -30)}`));
  return { ids: [...new Set([...team, ...seen].map((r) => r.id))], today: today!.d };
}

/** Each client's final plan that prints crisis steps on the card, the most important plan type first. */
export async function crisisPlans(tx: Tx, clientIds: string[]) {
  if (!clientIds.length) return new Map<string, Final>();
  const finals = await tx
    .select({ id: plans.id, clientId: plans.clientId, type: plans.type, version: plans.version, sections: plans.sections, content: plans.content })
    .from(plans)
    .where(and(inArray(plans.clientId, clientIds), eq(plans.status, "final")));
  const best = new Map<string, Final>();
  for (const p of finals
    .filter((x) => (x.sections as PlanSectionTemplate[]).some((s) => s.onCard))
    .sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type))) {
    if (!best.has(p.clientId)) best.set(p.clientId, p);
  }
  return best;
}
type Final = { id: string; version: number; sections: unknown; content: unknown };

/** The first steps section of a plan, without empty steps, or null. */
function stepsOf(p: Final | undefined): MyClient["plan"] {
  const section = (p?.sections as PlanSectionTemplate[] | undefined)?.find((s) => s.kind === "steps");
  const steps = section ? (((p!.content as Record<string, unknown>)[section.key] ?? []) as PlanStep[]).filter((x) => x.title.trim()) : [];
  return section && steps.length ? { id: p!.id, version: p!.version, title: section.title, steps } : null;
}

export function myClientRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/me/clients", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your individuals");
    const body = await inTenant(c, async (tx): Promise<MyClientList> => {
      const { ids, today } = await myClientIds(tx, me);
      if (!ids.length) return { items: [], today };
      const rows = await tx
        .select({ id: clients.id, firstName: clients.firstName, lastName: clients.lastName, city: clients.city, facility: facilities.name })
        .from(clients)
        .leftJoin(facilities, eq(facilities.id, clients.facilityId))
        .where(and(inArray(clients.id, ids), ne(clients.status, "discharged")))
        .orderBy(asc(clients.lastName), asc(clients.firstName));
      const withPlan = await crisisPlans(tx, ids);
      const next = await tx
        .select({ clientId: visits.clientId, at: sql<string>`to_char(min(${visits.scheduledStart}) at time zone app.viewer_zone(), 'YYYY-MM-DD"T"HH24:MI')` })
        .from(visits)
        .where(and(eq(visits.staffId, me), inArray(visits.clientId, ids), eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} >= now()`))
        .groupBy(visits.clientId);
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "my_clients", count: rows.length }));
      const items: MyClientRow[] = rows.map((x) => ({ ...x, plan: withPlan.has(x.id), nextVisit: split(next.find((n) => n.clientId === x.id)?.at ?? null) }));
      return { items, today };
    });
    return c.json(body);
  });

  r.get("/me/clients/:id", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your individuals");
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<MyClient | null> => {
      const { ids, today } = await myClientIds(tx, me);
      if (!ids.includes(id)) return null;
      const [row] = await tx
        .select({ k: clients, facility: facilities.name })
        .from(clients)
        .leftJoin(facilities, eq(facilities.id, clients.facilityId))
        .where(eq(clients.id, id));
      if (!row) return null;
      const k = row.k;
      // A consultant sees only those the agency may share with: the people who speak
      // for the client, and others with a signed release that has not ended.
      const people = await contactsOf(tx, id);
      const contacts = people ? shareableContacts(people, c.var.roles).items : [];
      const plan = stepsOf((await crisisPlans(tx, [id])).get(id));
      // VISIT-15, CRISIS-01: the BCBA a consultant tells after a crisis, with their work phone.
      const [bcba] = k.bcbaId ? await tx.select({ name: staff.name, phone: staff.phone }).from(staff).where(eq(staff.id, k.bcbaId)) : [];
      const auths = await tx
        .select({ name: vendorServices.name, unit: vendorServices.unit, authorized: authorizations.unitsAuthorized, used: authorizations.unitsUsed, endDate: authorizations.endDate })
        .from(authorizations)
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        .where(and(eq(authorizations.clientId, id), ne(authorizations.status, "ended")))
        .orderBy(asc(authorizations.endDate));
      const mine = and(eq(visits.staffId, me), eq(visits.clientId, id), ne(visits.status, "cancelled"));
      // A visit today that is not done yet (not checked in, or checked in and not out) is still
      // to come, even after its booked end: a late visit sits first under the next visits, not
      // under the last ones.
      const openToday = sql`(${visits.status} = 'scheduled' or (${visits.status} = 'in_progress' and ${visits.checkOutAt} is null)) and ${visits.scheduledStart} >= ${viewerTodayStart}`;
      const upcoming = await rowsQuery(tx, and(mine, sql`(${visits.scheduledEnd} >= now() or ${openToday})`)).limit(VISITS_SHOWN);
      const past = await rowsQuery(tx, and(mine, sql`${visits.scheduledEnd} < now()`, sql`not (${openToday})`, sql`${visits.scheduledStart} >= now() - interval '180 days'`));
      await tx.insert(auditEvents).values(audit(c, "view", "client", id, id, { screen: "field_client" }));
      return {
        today,
        client: {
          id: k.id,
          firstName: k.firstName,
          lastName: k.lastName,
          uci: k.uci,
          language: k.language,
          addressLine: k.addressLine,
          city: k.city,
          zip: k.zip,
          facility: row.facility,
          point: k.addressLat !== null && k.addressLng !== null ? { lat: Number(k.addressLat), lng: Number(k.addressLng) } : null,
        },
        contacts: contacts.map(({ id: cid, name, relationship, detail, phone, language, contactBy }) => ({ id: cid, name, relationship, detail, phone, language, contactBy })),
        bcba: bcba ? { name: bcba.name, phone: bcba.phone } : null,
        plan,
        units: auths.map((a) => ({ service: a.name, unit: a.unit, left: Math.max(0, a.authorized - a.used), endDate: a.endDate })),
        upcoming: upcoming.map(summaryOut),
        recent: past.slice(-VISITS_SHOWN).reverse().map(summaryOut),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
