// VISIT-38 (D-180): several individuals at one location. A consultant spends a
// day at a community partner's place and sees many individuals there, one
// after another. Each row becomes an ordinary visit with its own service log;
// group_id ties them, so the day changes as a whole. Every visit runs the
// checks one booking runs; a hard problem with any of them stops the whole day,
// and the warnings are asked once, together.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { auditEvents, authorizations, clients, facilities, visitGroups, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { VISIT_GROUP_MAX, type VisitGroup, type VisitGroupInput, type VisitGroupResult, type VisitStatus } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { AlreadyBooked, asBody, clock, id, Invalid, isoDate, NeedsOk } from "./parse.ts";
import { at, local } from "./time.ts";
import { placeColumns } from "./typed-visits.ts";
import { checkBooking, mustBeOwn, ownOnly } from "./visits.ts";

type Row = VisitGroupInput["rows"][number];
type Parsed = Required<Omit<VisitGroupInput, "rows">> & { rows: Row[] };

/** The day as sent: one location, one consultant, the visits in order, none overlapping, each individual once. */
export function parseGroup(raw: unknown): Parsed {
  const b = asBody(raw);
  const list = Array.isArray(b.rows) ? (b.rows as unknown[]) : [];
  if (!list.length) throw new Invalid("Add the individuals for this day");
  if (list.length > VISIT_GROUP_MAX) throw new Invalid(`A day holds at most ${VISIT_GROUP_MAX} visits`);
  const rows = list.map((x, i): Row => {
    const r = asBody(x);
    const start = clock(r.start, `Start time of visit ${i + 1}`);
    const end = clock(r.end, `End time of visit ${i + 1}`);
    if (end <= start) throw new Invalid(`Visit ${i + 1} ends before it starts`);
    return {
      ...(r.visitId === undefined || r.visitId === null ? {} : { visitId: id(r.visitId, "visit") }),
      clientId: id(r.clientId, "client"),
      authorizationId: id(r.authorizationId, "authorization"),
      start,
      end,
    };
  });
  rows.forEach((r, i) => {
    if (i > 0 && r.start < rows[i - 1]!.end) throw new Invalid(`Visit ${i + 1} starts before visit ${i} ends`);
  });
  if (new Set(rows.map((r) => r.clientId)).size !== rows.length) throw new Invalid("Each individual is in the day once");
  return { staffId: id(b.staffId, "staff member"), facilityId: id(b.facilityId, "Facility"), day: isoDate(b.day, "Date"), rows, acknowledge: b.acknowledge === true };
}

/** The day this visit was booked in: the place, and its visits still on, in order. */
export async function groupOf(tx: Tx, groupId: string): Promise<VisitGroup | null> {
  const [g] = await tx
    .select({ id: visitGroups.id, facilityId: facilities.id, facility: facilities.name })
    .from(visitGroups)
    .innerJoin(facilities, eq(facilities.id, visitGroups.facilityId))
    .where(eq(visitGroups.id, groupId));
  if (!g) return null;
  const rows = await dayVisits(tx, groupId);
  if (!rows.length) return null;
  const [auth] = await tx.select({ serviceId: authorizations.vendorServiceId }).from(authorizations).where(eq(authorizations.id, rows[0]!.authorizationId));
  return {
    id: g.id,
    facility: { id: g.facilityId, name: g.facility },
    serviceId: auth!.serviceId,
    day: rows[0]!.start.slice(0, 10),
    visits: rows.map((v) => ({
      id: v.id,
      client: { id: v.clientId, firstName: v.firstName, lastName: v.lastName, uci: v.uci },
      authorizationId: v.authorizationId,
      start: v.start.slice(11),
      end: v.end.slice(11),
      status: v.status,
    })),
  };
}

async function dayVisits(tx: Tx, groupId: string) {
  const rows = await tx
    .select({
      id: visits.id,
      clientId: visits.clientId,
      authorizationId: visits.authorizationId,
      staffId: visits.staffId,
      facilityId: visits.facilityId,
      status: visits.status,
      start: local(visits.scheduledStart),
      end: local(visits.scheduledEnd),
      firstName: clients.firstName,
      lastName: clients.lastName,
      uci: clients.uci,
    })
    .from(visits)
    .innerJoin(clients, eq(clients.id, visits.clientId))
    .where(and(eq(visits.groupId, groupId), ne(visits.status, "cancelled")))
    .orderBy(asc(visits.scheduledStart));
  return rows.map((r) => ({ ...r, start: r.start!, end: r.end!, status: r.status as VisitStatus }));
}

/** Each individual's authorization is theirs, asked before a visit is written, so the answer names who it is. */
async function ownAuthorizations(tx: Tx, rows: readonly Row[]) {
  if (!rows.length) return;
  const found = await tx
    .select({ id: authorizations.id, clientId: authorizations.clientId })
    .from(authorizations)
    .where(inArray(authorizations.id, rows.map((r) => r.authorizationId)));
  const bad = rows.filter((r) => !found.some((a) => a.id === r.authorizationId && a.clientId === r.clientId));
  if (!bad.length) return;
  const names = await tx.select({ id: clients.id, first: clients.firstName, last: clients.lastName }).from(clients).where(inArray(clients.id, bad.map((r) => r.clientId)));
  const who = (id: string) => names.find((n) => n.id === id);
  throw new Invalid(`These visits can't be booked:\n${bad.map((r) => `${who(r.clientId) ? `${who(r.clientId)!.first} ${who(r.clientId)!.last}` : "An individual"}: Choose one of this individual's authorizations`).join("\n")}`);
}

/**
 * The checks of one booking, visit by visit, once the day is written in this transaction, so the visits of the day are
 * seen at their new times and never clash with themselves. A refusal of any stops the day; the warnings ask once.
 */
async function checkDay(tx: Tx, g: Parsed, written: Array<Row & { visitId: string }>, facilityId: string) {
  if (!written.length) return;
  const names = new Map(
    (await tx.select({ id: clients.id, first: clients.firstName, last: clients.lastName }).from(clients).where(inArray(clients.id, written.map((r) => r.clientId)))).map((c) => [c.id, `${c.first} ${c.last}`]),
  );
  const refused: string[] = [];
  const asks: string[] = [];
  for (const r of written) {
    const who = names.get(r.clientId) ?? "An individual";
    try {
      await checkBooking(tx, { clientId: r.clientId, authorizationId: r.authorizationId, staffId: g.staffId, day: g.day, start: r.start, end: r.end, acknowledge: g.acknowledge, facilityId }, r.visitId);
    } catch (e) {
      if (e instanceof AlreadyBooked) refused.push(`${who}: already has a visit with ${e.booked.staff.name} at ${e.booked.start.time}`);
      else if (e instanceof NeedsOk) asks.push(`${who}: ${e.message}`);
      else if (e instanceof Invalid) refused.push(`${who}: ${e.message}`);
      else throw e;
    }
  }
  if (refused.length) throw new Invalid(`These visits can't be booked:\n${refused.join("\n")}`);
  if (asks.length) throw new NeedsOk(asks.join("\n"));
}

export function groupRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  r.post("/visits/groups", async (c) => {
    const g = parseGroup(await c.req.json().catch(() => null));
    mustBeOwn(c, g.staffId);
    if (g.rows.some((x) => x.visitId)) throw new Invalid("A new day has no visits in it yet");
    const body = await inTenant(c, async (tx): Promise<VisitGroupResult> => {
      const where = await placeColumns(tx, { place: "facility", facilityId: g.facilityId });
      await ownAuthorizations(tx, g.rows);
      const [group] = await tx.insert(visitGroups).values({ staffId: g.staffId, facilityId: where.facilityId!, createdBy: c.var.userId }).returning({ id: visitGroups.id });
      const made = await tx
        .insert(visits)
        .values(
          g.rows.map((x) => ({
            clientId: x.clientId,
            authorizationId: x.authorizationId,
            staffId: g.staffId,
            scheduledStart: at(g.day, x.start),
            scheduledEnd: at(g.day, x.end),
            ...where,
            groupId: group!.id,
            createdBy: c.var.userId,
            updatedBy: c.var.userId,
          })),
        )
        .returning({ id: visits.id, clientId: visits.clientId });
      await checkDay(tx, g, g.rows.map((x, i) => ({ ...x, visitId: made[i]!.id })), where.facilityId!);
      await tx.insert(auditEvents).values(made.map((v) => audit(c, "create", "visit", v.id, v.clientId, { group: group!.id })));
      return { groupId: group!.id, firstVisitId: made[0]!.id, made: made.length };
    });
    return c.json(body, 201);
  });

  // The whole day: a visit that started keeps its individual and its times; one left out that has not started is cancelled.
  r.patch("/visits/groups/:id", async (c) => {
    const groupId = c.req.param("id");
    if (!UUID.test(groupId)) return fail(c, 404, "NOT_FOUND", "Not found");
    const g = parseGroup(await c.req.json().catch(() => null));
    mustBeOwn(c, g.staffId);
    const body = await inTenant(c, async (tx): Promise<VisitGroupResult | null> => {
      const [group] = await tx.select().from(visitGroups).where(eq(visitGroups.id, groupId));
      if (!group) return null;
      const now = await dayVisits(tx, groupId);
      // SCHED-06: a consultant changes only a day that is their own.
      const own = ownOnly(c);
      if (!now.length || (own && now.some((v) => v.staffId !== own))) return null;
      const byId = new Map(now.map((v) => [v.id, v]));
      for (const x of g.rows) if (x.visitId && !byId.has(x.visitId)) throw new Invalid("A visit in the list is not part of this day. Open the day again");
      const name = (v: (typeof now)[number]) => `${v.firstName} ${v.lastName}`;
      const day = now[0]!.start.slice(0, 10);
      for (const v of now.filter((x) => x.status !== "scheduled")) {
        const x = g.rows.find((y) => y.visitId === v.id);
        if (!x) throw new Invalid(`${name(v)}'s visit has started, so it stays in the day`);
        if (x.start !== v.start.slice(11) || x.end !== v.end.slice(11) || g.day !== day || g.staffId !== v.staffId || g.facilityId !== v.facilityId) {
          throw new Invalid(`${name(v)}'s visit has started, so its time, day, consultant and location stay as they are`);
        }
      }
      for (const x of g.rows) {
        if (x.visitId && x.clientId !== byId.get(x.visitId)!.clientId) throw new Invalid("Take the individual out and add the other one instead");
      }
      const where = await placeColumns(tx, { place: "facility", facilityId: g.facilityId });
      if (group.staffId !== g.staffId || group.facilityId !== where.facilityId) {
        await tx.update(visitGroups).set({ staffId: g.staffId, facilityId: where.facilityId! }).where(eq(visitGroups.id, groupId));
      }
      const out = now.filter((v) => v.status === "scheduled" && !g.rows.some((x) => x.visitId === v.id));
      if (out.length) {
        await tx
          .update(visits)
          .set({ status: "cancelled", cancelReason: "Taken out of the day", updatedAt: new Date(), updatedBy: c.var.userId })
          .where(and(inArray(visits.id, out.map((v) => v.id)), eq(visits.status, "scheduled")));
      }
      const changed: Array<Row & { visitId: string }> = [];
      for (const x of g.rows.filter((y) => y.visitId)) {
        const v = byId.get(x.visitId!)!;
        if (v.status !== "scheduled") continue;
        const same = x.start === v.start.slice(11) && x.end === v.end.slice(11) && g.day === day && g.staffId === v.staffId && where.facilityId === v.facilityId && x.authorizationId === v.authorizationId;
        if (same) continue;
        await tx
          .update(visits)
          .set({ authorizationId: x.authorizationId, staffId: g.staffId, scheduledStart: at(g.day, x.start), scheduledEnd: at(g.day, x.end), ...where, updatedAt: new Date(), updatedBy: c.var.userId })
          .where(and(eq(visits.id, v.id), eq(visits.status, "scheduled")));
        changed.push({ ...x, visitId: v.id });
      }
      const fresh = g.rows.filter((y) => !y.visitId);
      await ownAuthorizations(tx, g.rows);
      const made = fresh.length
        ? await tx
            .insert(visits)
            .values(fresh.map((x) => ({ clientId: x.clientId, authorizationId: x.authorizationId, staffId: g.staffId, scheduledStart: at(g.day, x.start), scheduledEnd: at(g.day, x.end), ...where, groupId, createdBy: c.var.userId, updatedBy: c.var.userId })))
            .returning({ id: visits.id, clientId: visits.clientId })
        : [];
      await checkDay(tx, g, [...changed, ...fresh.map((x, i) => ({ ...x, visitId: made[i]!.id }))], where.facilityId!);
      const rows = [
        ...out.map((v) => audit(c, "update", "visit", v.id, v.clientId, { status: "cancelled", group: groupId })),
        ...changed.map((x) => audit(c, "update", "visit", x.visitId, x.clientId, { group: groupId })),
        ...made.map((v) => audit(c, "create", "visit", v.id, v.clientId, { group: groupId })),
      ];
      if (rows.length) await tx.insert(auditEvents).values(rows);
      const [first] = await dayVisits(tx, groupId);
      if (!first) throw new Invalid("A day needs at least one visit. Cancel the visits instead");
      return { groupId, firstVisitId: first.id, made: out.length + changed.length + made.length };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", "Not found");
  });

  return r;
}
