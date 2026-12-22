// SCHED-03, SCHED-04 (D-80): the weekly hours a person can work and the times
// that suit a client. Times are wall-clock times on the agency's clock, the
// session TimeZone withTenant sets, so a visit's start is compared as
// scheduled_start::time and its weekday as isodow. Booking outside them asks
// first (NeedsOk); with nothing set, nothing is checked.
import { Hono, type Context } from "hono";
import { asc, eq, sql, type SQL } from "drizzle-orm";
import { auditEvents, clientAvailability, clients, facilities, staff, staffAvailability, withTenant, type Db, type Tx } from "@tendline/db";
import {
  AVAILABILITY_MAX_WINDOWS,
  CLIENT_AVAILABILITY_KINDS,
  WEEKDAYS,
  type AvailabilityWindow,
  type ClientAvailability,
  type ClientAvailabilityWindow,
  type StaffAvailability,
  type Weekday,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { asBody, clock, Invalid, oneOf } from "./parse.ts";
import { agencyZone } from "./time.ts";

const hhmm = (t: string) => t.slice(0, 5);
const byTime = <T extends AvailabilityWindow>(a: T, b: T) => a.weekday - b.weekday || a.starts.localeCompare(b.starts);

/** A week of windows: each a weekday and a start before its end. Overlapping windows are allowed; they read as one. */
function parseWindows<K extends boolean>(raw: unknown, withKind: K): K extends true ? ClientAvailabilityWindow[] : AvailabilityWindow[] {
  const list = asBody(raw).windows;
  if (!Array.isArray(list)) throw new Invalid("Send the week as a list of windows");
  if (list.length > AVAILABILITY_MAX_WINDOWS) throw new Invalid(`Set at most ${AVAILABILITY_MAX_WINDOWS} stretches a week`);
  const out = list.map((w) => {
    const b = asBody(w);
    if (!WEEKDAYS.includes(b.weekday as Weekday)) throw new Invalid("Each stretch needs a day of the week");
    const starts = clock(b.starts, "From");
    const ends = clock(b.ends, "To");
    if (ends <= starts) throw new Invalid("Each stretch must end after it starts");
    const base = { weekday: b.weekday as Weekday, starts, ends };
    return withKind ? { ...base, kind: oneOf(b.kind, CLIENT_AVAILABILITY_KINDS, "Kind") } : base;
  });
  return out.sort(byTime) as K extends true ? ClientAvailabilityWindow[] : AvailabilityWindow[];
}

/** D-127: a facility's week, sent whole: weekday, starts and ends, as a person's hours. */
export function parseWeek(raw: unknown): AvailabilityWindow[] {
  return parseWindows(raw, false);
}

/** The agency's zone the weekly times are on (D-80), as an IANA name. */
export async function zone(tx: Tx): Promise<string> {
  const [z] = await tx.execute<{ zone: string }>(sql`select ${agencyZone} as zone`);
  return z!.zone;
}

export async function staffWeek(tx: Tx, staffId: string): Promise<StaffAvailability> {
  const rows = await tx
    .select({ weekday: staffAvailability.weekday, starts: staffAvailability.starts, ends: staffAvailability.ends })
    .from(staffAvailability)
    .where(eq(staffAvailability.staffId, staffId))
    .orderBy(asc(staffAvailability.weekday), asc(staffAvailability.starts));
  return { windows: rows.map((r) => ({ weekday: r.weekday as Weekday, starts: hhmm(r.starts), ends: hhmm(r.ends) })), zone: await zone(tx) };
}

async function setStaffWeek(tx: Tx, staffId: string, windows: AvailabilityWindow[]) {
  await tx.delete(staffAvailability).where(eq(staffAvailability.staffId, staffId));
  if (windows.length) await tx.insert(staffAvailability).values(windows.map((w) => ({ staffId, ...w })));
}

export async function clientWeek(tx: Tx, clientId: string): Promise<ClientAvailability> {
  const rows = await tx
    .select({ kind: clientAvailability.kind, weekday: clientAvailability.weekday, starts: clientAvailability.starts, ends: clientAvailability.ends })
    .from(clientAvailability)
    .where(eq(clientAvailability.clientId, clientId))
    .orderBy(asc(clientAvailability.weekday), asc(clientAvailability.starts));
  return { windows: rows.map((r) => ({ kind: r.kind, weekday: r.weekday as Weekday, starts: hhmm(r.starts), ends: hhmm(r.ends) })), zone: await zone(tx) };
}

/**
 * SCHED-03, SCHED-04: what asks first about a visit from one moment to another.
 * The person's hours, when they have any, must hold the whole visit on its
 * weekday; the client's suiting times, when they have any, likewise; and no
 * time the client avoids may touch it. A visit running past midnight fits no window.
 */
export async function availabilityProblems(tx: Tx, staffId: string, clientId: string, from: SQL, to: SQL): Promise<{ staff: boolean; clientSuits: boolean; clientAvoid: boolean }> {
  const [r] = await tx.execute<{ staff: boolean; suits: boolean; avoid: boolean }>(sql`
    with v as (select (${from})::timestamptz as s, (${to})::timestamptz as e),
    w as (select extract(isodow from v.s)::int as dow, v.s::time as st, v.e::time as et, v.s::date = v.e::date as same from v)
    select
      exists (select 1 from app.staff_availability a where a.staff_id = ${staffId})
        and not exists (select 1 from app.staff_availability a, w where a.staff_id = ${staffId} and w.same and a.weekday = w.dow and a.starts <= w.st and a.ends >= w.et) as staff,
      exists (select 1 from app.client_availability a where a.client_id = ${clientId} and a.kind = 'suits')
        and not exists (select 1 from app.client_availability a, w where a.client_id = ${clientId} and a.kind = 'suits' and w.same and a.weekday = w.dow and a.starts <= w.st and a.ends >= w.et) as suits,
      exists (select 1 from app.client_availability a, w where a.client_id = ${clientId} and a.kind = 'avoid' and a.weekday = w.dow and a.starts < w.et and a.ends > w.st) as avoid`);
  return { staff: r!.staff, clientSuits: r!.suits, clientAvoid: r!.avoid };
}

/** The words a booking's NeedsOk carries for availability, one sentence each; none when all is well. */
export async function availabilityWarnings(tx: Tx, staffId: string, clientId: string, from: SQL, to: SQL): Promise<string[]> {
  const p = await availabilityProblems(tx, staffId, clientId, from, to);
  if (!p.staff && !p.clientSuits && !p.clientAvoid) return [];
  const [person] = await tx.select({ name: staff.name }).from(staff).where(eq(staff.id, staffId));
  return [
    p.staff ? `This is outside the hours ${person!.name} can work.` : null,
    p.clientSuits ? "This is outside the times that suit the individual." : null,
    p.clientAvoid ? "The individual asked to avoid this time." : null,
  ].filter((x): x is string => x !== null);
}

/**
 * D-127: whether a visit or session from one moment to another falls outside
 * the hours a facility is open. A facility with none set is open at any time.
 */
export async function facilityClosed(tx: Tx, facilityId: string, from: SQL, to: SQL): Promise<boolean> {
  const [r] = await tx.execute<{ closed: boolean }>(sql`
    with v as (select (${from})::timestamptz as s, (${to})::timestamptz as e),
    w as (select extract(isodow from v.s)::int as dow, v.s::time as st, v.e::time as et, v.s::date = v.e::date as same from v)
    select exists (select 1 from app.facility_hours h where h.facility_id = ${facilityId})
      and not exists (select 1 from app.facility_hours h, w where h.facility_id = ${facilityId} and w.same and h.weekday = w.dow and h.starts <= w.st and h.ends >= w.et) as closed`);
  return r!.closed;
}

/** D-127: the words a booking's NeedsOk carries when the facility is closed then; null when it is open. */
export async function facilityWarning(tx: Tx, facilityId: string | null | undefined, from: SQL, to: SQL): Promise<string | null> {
  if (!facilityId || !(await facilityClosed(tx, facilityId, from, to))) return null;
  const [place] = await tx.select({ name: facilities.name }).from(facilities).where(eq(facilities.id, facilityId));
  return `${place!.name} is closed at this time.`;
}

export function availabilityRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const NO_STAFF = "No staff member with that ID";
  const NO_CLIENT = "No individual with that ID";

  // SCHED-03: the office reads and sets anyone's week.
  r.get("/staff/:id/availability", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_STAFF);
    const body = await inTenant(c, async (tx) => {
      const [person] = await tx.select({ id: staff.id }).from(staff).where(eq(staff.id, id));
      return person ? staffWeek(tx, id) : null;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_STAFF);
  });

  r.put("/staff/:id/availability", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_STAFF);
    const windows = parseWindows(await c.req.json().catch(() => null), false);
    const body = await inTenant(c, async (tx) => {
      const [person] = await tx.select({ id: staff.id }).from(staff).where(eq(staff.id, id));
      if (!person) return null;
      await setStaffWeek(tx, id, windows);
      await tx.insert(auditEvents).values(audit(c, "update", "staff", id, null, { availability: windows.length }));
      return staffWeek(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_STAFF);
  });

  // SCHED-03: or the person sets their own.
  r.get("/me/availability", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to see your hours");
    return c.json(await inTenant(c, (tx) => staffWeek(tx, me)));
  });

  r.put("/me/availability", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to set your hours");
    const windows = parseWindows(await c.req.json().catch(() => null), false);
    return c.json(
      await inTenant(c, async (tx) => {
        await setStaffWeek(tx, me, windows);
        await tx.insert(auditEvents).values(audit(c, "update", "staff", me, null, { availability: windows.length }));
        return staffWeek(tx, me);
      }),
    );
  });

  // SCHED-04: a client's times. Reading them is reading the client, so it is audited.
  r.get("/clients/:id/availability", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const body = await inTenant(c, async (tx) => {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
      if (!client) return null;
      await tx.insert(auditEvents).values(audit(c, "view", "client", id, id, { part: "availability" }));
      return clientWeek(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  r.put("/clients/:id/availability", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NO_CLIENT);
    const windows = parseWindows(await c.req.json().catch(() => null), true);
    const body = await inTenant(c, async (tx) => {
      const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
      if (!client) return null;
      await tx.delete(clientAvailability).where(eq(clientAvailability.clientId, id));
      if (windows.length) await tx.insert(clientAvailability).values(windows.map((w) => ({ clientId: id, ...w })));
      await tx.insert(auditEvents).values(audit(c, "update", "client", id, id, { availability: windows.length }));
      return clientWeek(tx, id);
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NO_CLIENT);
  });

  return r;
}
