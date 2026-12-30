// VISIT-31 (D-153): the month's usage of every open authorization: what is
// authorized, booked, done, submitted and approved. Units only, never money.
// The office reads everyone it may see; the consultant app reads the person's
// own individuals, with every visit they get, whoever does it.
import { Hono, type Context } from "hono";
import { sql, type SQL } from "drizzle-orm";
import { auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import { booksOnlyOwn, type ClientService, type ServiceUnit, type UsageDetail, type UsageMonth, type UsageNumbers, type UsageLine, type UsageWho, type UnitsPeriod } from "@tendline/contracts";
import { authorizedInMonth, monthsCovered, nextMonth, unitsFor, usageResult } from "@tendline/domain";
import { audit } from "./audit.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { myClientIds } from "./my-clients.ts";
import { minutesApart, viewerToday } from "./time.ts";
import { unitsPeriodOf } from "./units.ts";

/** "December 2026", for the questions the API asks. */
export const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Every version of an authorization under its newest one (`head`). Changing the terms moves the open visits to the new
 * version and leaves the billed ones on the old, so a month is counted over all of them, against the newest terms.
 */
const CHAIN = sql`chain as (
  select a.id as head, a.id, a.supersedes_id from app.authorizations a where not exists (select 1 from app.authorizations n where n.supersedes_id = a.id)
  union all
  select c.head, p.id, p.supersedes_id from chain c join app.authorizations p on p.id = c.supersedes_id
)`;

/** The month a visit counts in: the agency's day it starts on, the day it is billed for (D-26). */
const VISIT_MONTH = sql`to_char(v.scheduled_start, 'YYYY-MM')`;

/**
 * The visits on one side of the month's usage (D-156), so the logs under the tiles are the ones the tiles count: an
 * authorization's month is the supervisors' when they do most of its visits, as in `bySupervisors`.
 */
export const visitsBy = (who: UsageWho) => sql`(
  with recursive ${CHAIN}
  select x.id from (
    select v.id, count(*) filter (where 'bcba' = any (p.roles)) over w * 2 > count(*) over w as supervisor
    from app.visits v join chain c on c.id = v.authorization_id join app.staff p on p.id = v.staff_id
    where v.status not in ('cancelled', 'missed')
    window w as (partition by c.head, ${VISIT_MONTH})
  ) x where x.supervisor = ${who === "supervisor"})`;

interface Head extends Record<string, unknown> {
  id: string; number: string; start_date: string; end_date: string; units: string; period: UnitsPeriod; status: string;
  client_id: string; first_name: string; last_name: string; uci: string | null;
  center_id: string; center: string; service_id: string; service: string; code: string; sub_code: string | null; unit: ServiceUnit; kind: ClientService | null;
}
interface VisitLine extends Record<string, unknown> {
  head: string; month: string; status: string; units: string | null; minutes: number | null; done: boolean; staff_id: string; staff: string; supervisor: boolean;
}

const heads = (tx: Tx, where: SQL) =>
  tx.execute<Head>(sql`
    select a.id, a.number, a.start_date::text as start_date, a.end_date::text as end_date, a.units_authorized as units, coalesce(r.units_period, 'month') as period, a.status,
      k.id as client_id, k.first_name, k.last_name, k.uci, coalesce(r.id, f.id) as center_id, coalesce(r.short_name, r.name, f.name) as center,
      s.id as service_id, s.name as service, s.service_code as code, s.sub_code, s.unit, s.kind
    from app.authorizations a join app.clients k on k.id = a.client_id join app.vendor_services s on s.id = a.vendor_service_id
      -- D-179: a community partner's service names the partner where a center's names the center.
      left join app.regional_centers r on r.id = s.regional_center_id left join app.facilities f on f.id = s.facility_id
    where not exists (select 1 from app.authorizations n where n.supersedes_id = a.id) and ${where}`);

const linesOf = (tx: Tx, where: SQL) =>
  tx.execute<VisitLine>(sql`
    with recursive ${CHAIN}
    select c.head, ${VISIT_MONTH} as month, v.status, v.units, ${minutesApart(sql`v.scheduled_start`, sql`v.scheduled_end`)} as minutes,
      (v.check_out_at is not null) as done, p.id as staff_id, p.name as staff, 'bcba' = any (p.roles) as supervisor
    from app.visits v join chain c on c.id = v.authorization_id join app.staff p on p.id = v.staff_id
    where v.status not in ('cancelled', 'missed') and ${where}`);

const termsOf = (h: Head) => ({ startDate: h.start_date, endDate: h.end_date, unitsAuthorized: Number(h.units), unitsPeriod: h.period });

const SUBMITTED = new Set(["submitted", "approved", "billed", "locked"]);
const APPROVED = new Set(["approved", "billed", "locked"]);

function numbersOf(h: Head, lines: VisitLine[], month: string): UsageNumbers {
  const n: UsageNumbers = { authorized: authorizedInMonth(termsOf(h), month), scheduled: 0, completed: 0, used: 0, approved: 0 };
  for (const v of lines) {
    if (v.month !== month) continue;
    const units = v.units === null ? unitsFor(v.minutes ?? 0, h.unit) : Number(v.units);
    n.scheduled += units;
    if (v.done || v.status === "sent_back" || SUBMITTED.has(v.status)) n.completed += units;
    if (SUBMITTED.has(v.status)) n.used += units;
    if (APPROVED.has(v.status)) n.approved += units;
  }
  return { authorized: n.authorized, scheduled: round2(n.scheduled), completed: round2(n.completed), used: round2(n.used), approved: round2(n.approved) };
}

/** Whether supervisors do most of these visits. Null when there are none to tell by. */
const bySupervisors = (lines: { supervisor: boolean }[]) => (lines.length ? lines.filter((l) => l.supervisor).length * 2 > lines.length : null);

function rowOf(h: Head, lines: VisitLine[], month: string, supervisorServices: Set<string>): UsageLine {
  const people = new Map<string, { id: string; name: string; n: number }>();
  for (const l of lines) people.set(l.staff_id, { id: l.staff_id, name: l.staff, n: (people.get(l.staff_id)?.n ?? 0) + 1 });
  const numbers = numbersOf(h, lines, month);
  return {
    id: h.id,
    client: { id: h.client_id, firstName: h.first_name, lastName: h.last_name, uci: h.uci },
    service: { name: h.service, code: h.sub_code ? `${h.code}-${h.sub_code}` : h.code, unit: h.unit, kind: h.kind },
    who: (bySupervisors(lines) ?? supervisorServices.has(h.service_id)) ? "supervisor" : "consultant",
    staff: [...people.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map(({ id, name }) => ({ id, name })),
    numbers,
    ...usageResult(numbers, h.unit),
  };
}

const ORDER = { short: 0, over: 1, on_track: 2 } as const;
const asHours = (r: UsageLine) => (r.service.unit === "15min" ? r.gap / 4 : r.gap);

/** The units the month would hold with one more visit, and its target. For the question before booking. */
export async function monthWith(tx: Tx, a: { id: string; startDate: string; endDate: string; unitsAuthorized: number; vendorServiceId: string }, unit: ServiceUnit, month: string, except?: string): Promise<{ authorized: number; scheduled: number }> {
  const [found] = await tx.execute<{ period: UnitsPeriod }>(sql`select ${unitsPeriodOf(a.vendorServiceId)} as period`);
  const lines = await linesOf(tx, sql`c.head = ${a.id} and ${VISIT_MONTH} = ${month} ${except ? sql`and v.id <> ${except}` : sql``}`);
  const scheduled = lines.reduce((sum, v) => sum + (v.units === null ? unitsFor(v.minutes ?? 0, unit) : Number(v.units)), 0);
  return { authorized: authorizedInMonth({ ...a, unitsPeriod: found!.period }, month), scheduled: round2(scheduled) };
}

/** One authorization's month in hours, for Today (D-173). Days and visits are not hours, so services billed by them are left out. */
export interface MonthHours {
  client: { id: string; firstName: string; lastName: string };
  center: { id: string; name: string };
  done: number;
  authorized: number;
}

/** VISIT-31: this month's hours done and authorized for every authorization that covers it, counted as on the usage cards. `ids`: only these individuals. */
export async function hoursOfMonth(tx: Tx, today: string, ids: readonly string[] | null): Promise<MonthHours[]> {
  const at = today.slice(0, 7);
  const own = (col: SQL) => (ids ? sql`${col} = any (${sql.param(`{${ids.join(",")}}`)}::uuid[])` : sql`true`);
  const found = await heads(tx, sql`s.unit in ('hour', '15min') and a.start_date < ${`${nextMonth(at)}-01`}::date and a.end_date >= ${`${at}-01`}::date and ${own(sql`a.client_id`)}`);
  const lines = await linesOf(tx, sql`${VISIT_MONTH} = ${at} and ${own(sql`v.client_id`)}`);
  return found.flatMap((h) => {
    const n = numbersOf(h, lines.filter((l) => l.head === h.id), at);
    // One ended early, as at discharge, has no target from then on.
    if (h.status === "ended" && h.end_date >= today && !n.scheduled) return [];
    const hours = (units: number) => (h.unit === "15min" ? units / 4 : units);
    return [{ client: { id: h.client_id, firstName: h.first_name, lastName: h.last_name }, center: { id: h.center_id, name: h.center }, done: hours(n.completed), authorized: hours(n.authorized) }];
  });
}

export function usageRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  /**
   * The services supervisors do, for an authorization with no visit yet. Read for the whole agency, so the office and
   * the consultant app put it on the same card. Only service IDs come out.
   */
  const supervisorServices = (c: Context<Env>) =>
    withTenant(db, { tenantId: c.var.tenantId }, async (tx) => {
      const found = await tx.execute<{ id: string }>(sql`
        select a.vendor_service_id as id from app.visits v join app.authorizations a on a.id = v.authorization_id join app.staff p on p.id = v.staff_id
        where v.status not in ('cancelled', 'missed')
        group by a.vendor_service_id having count(*) filter (where 'bcba' = any (p.roles)) * 2 > count(*)`);
      return new Set(found.map((x) => x.id));
    });

  /** `mine`: only this person's own individuals. */
  async function month(c: Context<Env>, mine: string | null): Promise<UsageMonth> {
    const services = await supervisorServices(c);
    return inTenant(c, async (tx) => {
      const [now] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const today = now!.d;
      const asked = c.req.query("month") ?? "";
      const at = MONTH.test(asked) ? asked : today.slice(0, 7);
      const ids = mine ? (await myClientIds(tx, mine)).ids : null;
      const own = (col: SQL) => (ids ? sql`${col} = any (${sql.param(`{${ids.join(",")}}`)}::uuid[])` : sql`true`);
      const found = await heads(tx, sql`a.start_date < ${`${nextMonth(at)}-01`}::date and a.end_date >= ${`${at}-01`}::date and ${own(sql`a.client_id`)}`);
      const lines = new Map<string, VisitLine[]>();
      for (const l of await linesOf(tx, sql`${VISIT_MONTH} = ${at} and ${own(sql`v.client_id`)}`)) lines.set(l.head, [...(lines.get(l.head) ?? []), l]);
      const rows = found
        .map((h) => ({ h, row: rowOf(h, lines.get(h.id) ?? [], at, services) }))
        // One ended early, as at discharge, has no target from then on. The months with visits stay.
        .filter(({ h, row }) => h.status !== "ended" || h.end_date < today || at < today.slice(0, 7) || row.numbers.scheduled > 0)
        .map(({ row }) => row)
        .sort((a, b) => ORDER[a.result] - ORDER[b.result] || asHours(b) - asHours(a) || a.client.lastName.localeCompare(b.client.lastName) || a.service.name.localeCompare(b.service.name));
      await tx.insert(auditEvents).values(audit(c, "view", "authorization", null, null, { list: mine ? "my_usage" : "usage", month: at, count: rows.length }));
      return { month: at, today, rows };
    });
  }

  async function one(c: Context<Env>, id: string, mine: string | null): Promise<UsageDetail | null> {
    const services = await supervisorServices(c);
    return inTenant(c, async (tx) => {
      const [now] = await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`);
      const today = now!.d;
      const asked = c.req.query("month") ?? "";
      const at = MONTH.test(asked) ? asked : today.slice(0, 7);
      const [h] = await heads(tx, sql`a.id = ${id}`);
      if (!h || (mine && !(await myClientIds(tx, mine)).ids.includes(h.client_id))) return null;
      const lines = [...(await linesOf(tx, sql`c.head = ${id}`))];
      const terms = termsOf(h);
      const upTo = [at > today.slice(0, 7) ? at : today.slice(0, 7), h.end_date.slice(0, 7)].sort()[0]!;
      const months: UsageDetail["months"] = [];
      for (let m = h.start_date.slice(0, 7); m <= upTo; m = nextMonth(m)) {
        const numbers = numbersOf(h, lines, m);
        months.push({ month: m, numbers, ...usageResult(numbers, h.unit) });
      }
      const covers = monthsCovered(terms);
      await tx.insert(auditEvents).values(audit(c, "view", "authorization", id, h.client_id, { usage: at }));
      const inMonth = lines.filter((l) => l.month === at);
      const row = rowOf(h, inMonth, at, services);
      return { month: at, today, row, authorization: { number: h.number, startDate: h.start_date, endDate: h.end_date, units: terms.unitsAuthorized, unitsPeriod: h.period, months: round2(covers), perMonth: h.period === "month" ? terms.unitsAuthorized : covers > 0 ? round2(terms.unitsAuthorized / covers) : 0 }, months };
    });
  }

  const NONE = "No authorization with that ID";
  // ?month=2026-12, this month when missing.
  r.get("/usage", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's usage");
    return c.json(await month(c, null));
  });
  r.get("/usage/:id", async (c) => {
    if (booksOnlyOwn(c.var.roles) && c.var.userId) return fail(c, 403, "FORBIDDEN", "Your role can't open the agency's usage");
    const id = c.req.param("id");
    const found = UUID.test(id) ? await one(c, id, null) : null;
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", NONE);
  });
  r.get("/me/usage", async (c) => {
    const me = c.var.userId;
    return me ? c.json(await month(c, me)) : fail(c, 401, "AUTH_REQUIRED", "Sign in to see your individuals' usage");
  });
  r.get("/me/usage/:id", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your individuals' usage");
    const id = c.req.param("id");
    const found = UUID.test(id) ? await one(c, id, me) : null;
    return found ? c.json(found) : fail(c, 404, "NOT_FOUND", NONE);
  });
  return r;
}
