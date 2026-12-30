// VISIT-17 (D-111): Community partners for the office: every place with who is
// assigned, its next session and what stops its work from being paid or billed,
// and one place with its individuals and who to call. Reading only: the places
// themselves change in facilities.ts, their sessions in facility-sessions.ts.
// A reader who does not see the schedule or incidents gets null for those parts.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { auditEvents, clientContacts, clients, clientTeam, facilities, facilitySessions, facilityShifts, incidents, placeAssignments, staff, vendorServices, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { roleCan, type PartnerContact, type PartnerDetail, type PartnerPlace, type PartnerPlaces, type StaffRole } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { authorizationsOf } from "./centers.ts";
import { listFacilities } from "./facilities.ts";
import { sessionOverdue, sessionUnbilled } from "./facility-sessions.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { dayOf, dayStart, local, split, viewerToday } from "./time.ts";

const NOT_FOUND = "No community partner with that ID";

/** Every place, or one, with what the reader's roles let them see of it. Who is assigned is for those who assign: anyone else reads only their own (VISIT-18). */
async function placesFor(tx: Tx, roles: readonly StaffRole[], only?: string): Promise<PartnerPlace[]> {
  const places = await listFacilities(tx, only);
  if (!places.length) return [];
  const at = <T extends { facilityId: string | null }>(rows: T[], id: string) => rows.filter((r) => r.facilityId === id);
  const here = inArray(facilitySessions.facilityId, places.map((p) => p.id));
  const assigned = roleCan(roles, "place_assignments", "write")
    ? await tx
        .select({ facilityId: placeAssignments.facilityId, name: staff.name })
        .from(placeAssignments)
        .innerJoin(staff, eq(staff.id, placeAssignments.staffId))
        .where(and(inArray(placeAssignments.facilityId, places.map((p) => p.id)), isNull(placeAssignments.endedOn), eq(staff.active, true)))
        .orderBy(asc(staff.name))
    : null;
  const unbilled = await tx
    .select({ facilityId: facilitySessions.facilityId, n: sql<number>`count(*)::int` })
    .from(facilitySessions)
    .where(and(here, sessionUnbilled))
    .groupBy(facilitySessions.facilityId);
  const sessions = roleCan(roles, "schedule", "read")
    ? await tx
        .select({
          id: facilitySessions.id,
          facilityId: facilitySessions.facilityId,
          staff: { id: staff.id, name: staff.name },
          service: facilitySessions.service,
          status: facilitySessions.status,
          start: local(facilitySessions.scheduledStart),
          overdue: sessionOverdue,
        })
        .from(facilitySessions)
        .innerJoin(staff, eq(staff.id, facilitySessions.staffId))
        .where(and(here, sql`(${sessionOverdue} or (${facilitySessions.status} = 'scheduled' and ${facilitySessions.scheduledEnd} >= now()))`))
        .orderBy(asc(facilitySessions.scheduledStart))
    : null;
  return places.map((p) => {
    const next = sessions && at(sessions, p.id).find((s) => !s.overdue);
    return {
      ...p,
      assigned: assigned && at(assigned, p.id).map((a) => a.name),
      schedule: sessions && {
        next: next ? { start: split(next.start)!, service: next.service } : null,
        toFix: at(sessions, p.id)
          .filter((s) => s.overdue)
          .map(({ id, staff: who, service, status, start }) => ({ id, staff: who, service, status, scheduledStart: split(start)! })),
      },
      unbilled: at(unbilled, p.id)[0]?.n ?? 0,
    };
  });
}

/** The active clients who belong to a place, with who works with them and, for a reader of the schedule, their last and next visit. */
async function individualsAt(tx: Tx, id: string, seesVisits: boolean): Promise<PartnerDetail["individuals"]> {
  const rows = await tx
    .select({
      id: clients.id,
      firstName: clients.firstName,
      lastName: clients.lastName,
      uci: clients.uci,
      // clients.id in plain SQL: in a one-table select Drizzle writes the column alone, and "id" here would be the visit's.
      last: sql<string | null>`(select ${dayOf(sql`max(v.check_in_at)`)} from ${visits} v where v.client_id = clients.id and v.status <> 'cancelled')`,
      next: sql<string | null>`(select ${local(sql`min(v.scheduled_start)`)} from ${visits} v
        where v.client_id = clients.id and v.status = 'scheduled' and v.scheduled_end >= now())`,
    })
    .from(clients)
    .where(and(eq(clients.facilityId, id), eq(clients.status, "active")))
    .orderBy(asc(clients.lastName), asc(clients.firstName));
  const team = rows.length
    ? await tx
        .select({ clientId: clientTeam.clientId, name: staff.name })
        .from(clientTeam)
        .innerJoin(staff, eq(staff.id, clientTeam.staffId))
        .where(
          and(
            inArray(clientTeam.clientId, rows.map((r) => r.id)),
            eq(clientTeam.role, "consultant"),
            sql`(${clientTeam.endedOn} is null or ${clientTeam.endedOn} > current_date)`,
          ),
        )
        .orderBy(asc(staff.name))
    : [];
  return rows.map(({ last, next, ...r }) => ({
    ...r,
    consultants: [...new Set(team.filter((m) => m.clientId === r.id).map((m) => m.name))],
    lastVisit: seesVisits ? last : null,
    nextVisit: seesVisits ? split(next) : null,
  }));
}

async function visitsAt(tx: Tx, id: string, today: string, individuals: PartnerDetail["individuals"]): Promise<PartnerDetail["visits"]> {
  const month = `${today.slice(0, 7)}-01`;
  const monthEnd = sql`((${month}::date + interval '1 month')::timestamp at time zone app.viewer_zone())`;
  const [n] = await tx
    .select({
      done: sql<number>`count(*) filter (where ${visits.checkInAt} is not null)::int`,
      booked: sql<number>`count(*) filter (where ${visits.status} = 'scheduled' and ${visits.scheduledEnd} >= now())::int`,
    })
    .from(visits)
    .where(and(eq(visits.facilityId, id), ne(visits.status, "cancelled"), sql`${visits.scheduledStart} >= ${dayStart(month)}`, sql`${visits.scheduledStart} < ${monthEnd}`));
  const [week] = await tx.execute<{ from: string }>(sql`select (${today}::date - 6)::text as "from"`);
  return { ...n!, seenThisWeek: individuals.filter((x) => x.lastVisit !== null && x.lastVisit >= week!.from).length };
}

async function incidentsAt(tx: Tx, id: string, today: string): Promise<PartnerDetail["incidents"]> {
  const rows = await tx
    .select({
      id: incidents.id,
      firstName: clients.firstName,
      lastName: clients.lastName,
      day: dayOf(incidents.occurredAt),
      open: sql<boolean>`${incidents.reviewedAt} is null`,
      recent: sql<boolean>`${incidents.occurredAt} >= ${dayStart(today, -90)}`,
    })
    .from(incidents)
    .innerJoin(clients, eq(clients.id, incidents.clientId))
    .where(and(eq(clients.facilityId, id), sql`(${incidents.reviewedAt} is null or ${incidents.occurredAt} >= ${dayStart(today, -90)})`))
    .orderBy(asc(incidents.occurredAt));
  return {
    open: rows.filter((r) => r.open).map(({ id: incident, firstName, lastName, day }) => ({ id: incident, firstName, lastName, day: day! })),
    last90: rows.filter((r) => r.recent).length,
  };
}

/** One line per person: a house manager is a contact of every individual they look after. The first phone wins. */
function people<T extends PartnerContact>(rows: T[]): T[] {
  const byName = new Map<string, T>();
  for (const r of rows) {
    const had = byName.get(r.name);
    if (!had) byName.set(r.name, r);
    else if (!had.phone && r.phone) byName.set(r.name, { ...had, phone: r.phone });
  }
  return [...byName.values()];
}

/** PORTAL-04: the house managers of the individuals here, and who is on shift now. */
async function contactsAt(tx: Tx, id: string): Promise<Pick<PartnerDetail, "managers" | "onShift">> {
  const managers = await tx
    .select({ name: clientContacts.name, phone: clientContacts.phone })
    .from(clientContacts)
    .innerJoin(clients, eq(clients.id, clientContacts.clientId))
    .where(and(eq(clients.facilityId, id), eq(clients.status, "active"), eq(clientContacts.relationship, "facility"), eq(clientContacts.houseManager, true), isNull(clientContacts.archivedAt)))
    .orderBy(asc(clientContacts.name));
  const shifts = await tx
    .select({ name: clientContacts.name, phone: clientContacts.phone, until: local(facilityShifts.endsAt) })
    .from(facilityShifts)
    .innerJoin(clientContacts, eq(clientContacts.id, facilityShifts.contactId))
    .where(and(eq(facilityShifts.facilityId, id), sql`${facilityShifts.startsAt} <= now()`, sql`${facilityShifts.endsAt} > now()`))
    .orderBy(asc(clientContacts.name));
  return { managers: people(managers), onShift: people(shifts.map((s) => ({ ...s, until: split(s.until)! }))) };
}

export function partnerRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.get("/partners", async (c) => c.json({ items: await inTenant(c, (tx) => placesFor(tx, c.var.roles)) } satisfies PartnerPlaces));

  r.get("/partners/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<PartnerDetail | null> => {
      const [facility] = await placesFor(tx, c.var.roles, id);
      if (!facility) return null;
      const [now] = await tx.execute<{ today: string }>(sql`select ${viewerToday} as today`);
      const seesVisits = roleCan(c.var.roles, "schedule", "read");
      const individuals = await individualsAt(tx, id, seesVisits);
      // The page names the individuals of a place, so reading it is on record (PLAT-02).
      await tx.insert(auditEvents).values(audit(c, "view", "facility", id, null, { count: individuals.length }));
      return {
        facility,
        individuals,
        visits: seesVisits ? await visitsAt(tx, id, now!.today, individuals) : null,
        incidents: roleCan(c.var.roles, "incidents", "approve") ? await incidentsAt(tx, id, now!.today) : null,
        ...(await contactsAt(tx, id)),
      };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // AUTH-04, D-179: every authorization on a service this partner pays for, what ends first on top.
  r.get("/partners/:id/authorizations", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx) => {
      const [place] = await tx.select({ id: facilities.id }).from(facilities).where(eq(facilities.id, id));
      if (!place) return null;
      const list = await authorizationsOf(tx, id, eq(vendorServices.facilityId, id));
      // The list names individuals, so reading it is on record (PLAT-02).
      await tx.insert(auditEvents).values(audit(c, "view", "facility", id, null, { list: "authorizations", count: list.items.length }));
      return list;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
