// PAY-01, PAY-02: pay periods and their export. Until T&K's payroll provider
// and its import format are known (Q-09) the export is a plain CSV: one line
// per staff member, day and pay code, with hours, miles and amounts.
//
// A period holds every approved visit, done facility session (VISIT-10) and approved
// time outside visits (TIME-04) not yet paid that is dated on or before
// its last day. Exporting snapshots those lines and stamps the visits, so a
// visit approved after its own period was exported goes to the next export as
// a late line (PAY-02). Exported periods are locked in the database (0033).
import { Hono, type Context } from "hono";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { auditEvents, facilitySessions, payExportLines, payPeriods, payrollPushes, staff, tenantFlags, timeEntries, timeOffPaid, visits, withTenant, type Db, type Tx } from "@tendline/db";
import type { PayrollPusher } from "@tendline/adapter-payroll";
import { withSpan } from "@tendline/telemetry";
import { isSessionLine, sessionPayCode, tenantFlagOn, VISIT_PAYABLE_STATUSES, type PayLine, type PrivatePayService, type PayPeriodDetail, type PayPeriodInput, type PayPeriodSummary, type PayrollOverview, type PayChecks, type AgencyRules } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { unpaidTimeOff } from "./time-off.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, pgCode, UUID, zoneOf } from "./http.ts";
import { mileageCents } from "@tendline/domain";
import { dayOf } from "./time.ts";
import { cell } from "./visits.ts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A period runs at most this many days (the database holds the same rule). */
const MAX_DAYS = 32;
/** The first period, with none before it, covers the two weeks to yesterday. */
const FIRST_DAYS = 14;
/** At most this many periods are made in one read: a year of two-week periods, and some. */
const MAX_MADE = 30;
/** Excel reads a UTF-8 CSV correctly only with the byte order mark. */
const BOM = String.fromCharCode(0xfeff);
/** Visits that count as worked and approved. */
const NOT_FOUND = "No pay period with that ID";

type PeriodRow = typeof payPeriods.$inferSelect & { exportedByName: string | null; exportedOn: string | null };
/** One approved, unpaid visit, as it goes into a line. */
type VisitPay = { kind: "visit" | "session" | "time" | "time_off"; visitId: string; staffId: string; name: string; day: string; payCode: string; hours: number; miles: number; mileageCents: number; unratedMiles: number; expensesCents: number };

const round2 = (n: number) => Math.round(n * 100) / 100;
const round1 = (n: number) => Math.round(n * 10) / 10;

const paid = sql.join(VISIT_PAYABLE_STATUSES.map((st) => sql`${st}`), sql`, `);

/** EXP-01: what a trip's miles pay at its rate; with no rate the miles are unrated, not free. */
function milesPay(raw: string | null, rate: number | null): Pick<VisitPay, "miles" | "mileageCents" | "unratedMiles"> {
  const miles = Number(raw ?? 0);
  if (rate === null) return { miles, mileageCents: 0, unratedMiles: miles };
  return { miles, mileageCents: mileageCents(miles, Number(rate)), unratedMiles: 0 };
}

/** Approved visits not yet paid, dated on or before the period's last day. */
async function unpaidVisits(tx: Tx, endsOn: string): Promise<VisitPay[]> {
  const rows = await tx.execute<{
    visit_id: string; staff_id: string; name: string; day: string; pay_code: string; minutes: string; miles: string | null; rate: number | null; expenses_cents: string;
  }>(sql`
    select v.id as visit_id, v.staff_id, st.name, v.scheduled_start::date::text as day,
      vs.service_code || coalesce('-' || vs.sub_code, '') as pay_code,
      extract(epoch from (v.check_out_at - v.check_in_at)) / 60 as minutes,
      t.claimed_miles as miles,
      -- EXP-01: the rate kept at check-in, else the agency's rate in effect that day (set later). Null: no rate at all, never $0.
      coalesce(t.rate_mills, (select mr.rate_mills from app.mileage_rates mr where mr.effective_from <= v.scheduled_start::date order by mr.effective_from desc limit 1)) as rate,
      (select coalesce(sum(e.amount_cents), 0) from app.visit_expenses e where e.visit_id = v.id) as expenses_cents
    from app.visits v
    join app.staff st on st.id = v.staff_id
    join app.authorizations a on a.id = v.authorization_id
    join app.vendor_services vs on vs.id = a.vendor_service_id
    left join app.trips t on t.visit_id = v.id
    where v.status in (${paid})
      and v.pay_period_id is null
      and v.check_in_at is not null and v.check_out_at is not null
      and v.scheduled_start::date <= ${endsOn}::date
      -- Visits before the first pay period were paid before Tendline ran payroll.
      and v.scheduled_start::date >= (select min(pp.starts_on) from app.pay_periods pp)`);
  return rows.map((r) => ({
    kind: "visit" as const,
    visitId: r.visit_id,
    staffId: r.staff_id,
    name: r.name,
    day: r.day,
    payCode: r.pay_code,
    hours: Math.max(0, Number(r.minutes)) / 60,
    ...milesPay(r.miles, r.rate),
    expensesCents: Number(r.expenses_cents),
  }));
}

/**
 * VISIT-10: done facility sessions not yet paid, dated on or before the
 * period's last day. Paid by their hours under a pay code of their own, with
 * the drive to them when the agency pays it (Q-29); no expenses.
 */
async function unpaidSessions(tx: Tx, endsOn: string): Promise<VisitPay[]> {
  const rows = await tx.execute<{ id: string; staff_id: string; name: string; day: string; service: string; minutes: string; miles: string | null; rate: number | null }>(sql`
    select fs.id, fs.staff_id, st.name, fs.scheduled_start::date::text as day, fs.service,
      extract(epoch from (fs.check_out_at - fs.check_in_at)) / 60 as minutes,
      t.claimed_miles as miles,
      -- EXP-01: the rate kept at check-in, else the agency's rate in effect that day (set later). Null: no rate at all, never $0.
      coalesce(t.rate_mills, (select mr.rate_mills from app.mileage_rates mr where mr.effective_from <= fs.scheduled_start::date order by mr.effective_from desc limit 1)) as rate
    from app.facility_sessions fs
    join app.staff st on st.id = fs.staff_id
    left join app.trips t on t.session_id = fs.id
    where fs.status = 'done'
      and fs.pay_period_id is null
      and fs.check_in_at is not null and fs.check_out_at is not null
      and fs.scheduled_start::date <= ${endsOn}::date
      and fs.scheduled_start::date >= (select min(pp.starts_on) from app.pay_periods pp)`);
  return rows.map((r) => ({
    kind: "session" as const,
    visitId: r.id,
    staffId: r.staff_id,
    name: r.name,
    day: r.day,
    payCode: sessionPayCode(r.service as PrivatePayService),
    hours: Math.max(0, Number(r.minutes)) / 60,
    ...milesPay(r.miles, r.rate),
    expensesCents: 0,
  }));
}

/**
 * TIME-04 (D-70): approved time outside visits not yet paid, dated on or before
 * the period's last day, by its hours under its kind's earning code. It is not
 * a visit, so it adds hours to a line and no visit count; no miles or expenses.
 */
async function unpaidTime(tx: Tx, endsOn: string): Promise<VisitPay[]> {
  const rows = await tx.execute<{ id: string; staff_id: string; name: string; day: string; pay_code: string; minutes: string }>(sql`
    select t.id, t.staff_id, st.name, t.starts_at::date::text as day, k.earning_code as pay_code,
      extract(epoch from (t.ends_at - t.starts_at)) / 60 as minutes
    from app.time_entries t
    join app.staff st on st.id = t.staff_id
    join app.time_kinds k on k.id = t.kind_id
    where t.status = 'approved'
      and t.pay_period_id is null
      and t.starts_at::date <= ${endsOn}::date
      and t.starts_at::date >= (select min(pp.starts_on) from app.pay_periods pp)`);
  return rows.map((r) => ({
    kind: "time" as const,
    visitId: r.id,
    staffId: r.staff_id,
    name: r.name,
    day: r.day,
    payCode: r.pay_code,
    hours: Math.max(0, Number(r.minutes)) / 60,
    miles: 0,
    mileageCents: 0,
    unratedMiles: 0,
    expensesCents: 0,
  }));
}

/** PTO-05 (D-112): approved paid time off, one item a day, under its kind's earning code. No visit count, miles or expenses. */
async function unpaidOff(tx: Tx, endsOn: string): Promise<VisitPay[]> {
  return (await unpaidTimeOff(tx, endsOn)).map((o) => ({
    kind: "time_off" as const,
    visitId: o.id,
    staffId: o.staffId,
    name: o.name,
    day: o.day,
    payCode: o.payCode,
    hours: o.hours,
    miles: 0,
    mileageCents: 0,
    unratedMiles: 0,
    expensesCents: 0,
  }));
}

/** Everything a period pays: approved visits, done sessions, approved time outside visits and paid time off. */
async function unpaidWork(tx: Tx, endsOn: string): Promise<VisitPay[]> {
  return [...(await unpaidVisits(tx, endsOn)), ...(await unpaidSessions(tx, endsOn)), ...(await unpaidTime(tx, endsOn)), ...(await unpaidOff(tx, endsOn))];
}

/** Visits grouped into export lines: per staff member, day and pay code; by name, then day. */
function linesOf(items: VisitPay[], startsOn: string): PayLine[] {
  const by = new Map<string, PayLine>();
  for (const v of items) {
    const key = `${v.staffId}|${v.day}|${v.payCode}`;
    const line = by.get(key) ?? {
      staff: { id: v.staffId, name: v.name },
      day: v.day,
      payCode: v.payCode,
      visits: 0,
      hours: 0,
      miles: 0,
      mileageCents: 0,
      unratedMiles: 0,
      expensesCents: 0,
      late: v.day < startsOn,
    };
    if (v.kind === "visit" || v.kind === "session") line.visits += 1;
    line.hours += v.hours;
    line.miles += v.miles;
    line.mileageCents += v.mileageCents;
    line.unratedMiles += v.unratedMiles;
    line.expensesCents += v.expensesCents;
    by.set(key, line);
  }
  return [...by.values()]
    .map((l) => ({ ...l, hours: round2(l.hours), miles: round1(l.miles), unratedMiles: round1(l.unratedMiles) }))
    .sort((a, b) => a.staff.name.localeCompare(b.staff.name) || a.day.localeCompare(b.day) || a.payCode.localeCompare(b.payCode));
}

/** The lines an exported period holds. */
async function storedLines(tx: Tx, periodId: string): Promise<PayLine[]> {
  const rows = await tx
    .select({ l: payExportLines, name: staff.name })
    .from(payExportLines)
    .innerJoin(staff, eq(staff.id, payExportLines.staffId))
    .where(eq(payExportLines.payPeriodId, periodId));
  return rows
    .map(({ l, name }) => ({
      staff: { id: l.staffId, name },
      day: l.day,
      payCode: l.payCode,
      visits: l.visits,
      hours: l.hours,
      miles: l.miles,
      mileageCents: l.mileageCents,
      unratedMiles: 0,
      expensesCents: l.expensesCents,
      late: l.late,
    }))
    .sort((a, b) => a.staff.name.localeCompare(b.staff.name) || a.day.localeCompare(b.day) || a.payCode.localeCompare(b.payCode));
}

function summaryOf(p: PeriodRow, lines: PayLine[]): PayPeriodSummary {
  return {
    id: p.id,
    startsOn: p.startsOn,
    endsOn: p.endsOn,
    status: p.status,
    exportedOn: p.exportedOn,
    exportedBy: p.exportedBy && p.exportedByName ? { id: p.exportedBy, name: p.exportedByName } : null,
    staff: new Set(lines.map((l) => l.staff.id)).size,
    visits: lines.reduce((n, l) => n + (isSessionLine(l) ? 0 : l.visits), 0),
    sessions: lines.reduce((n, l) => n + (isSessionLine(l) ? l.visits : 0), 0),
    hours: round2(lines.reduce((n, l) => n + l.hours, 0)),
    miles: round1(lines.reduce((n, l) => n + l.miles, 0)),
    mileageCents: lines.reduce((n, l) => n + l.mileageCents, 0),
    unratedMiles: round1(lines.reduce((n, l) => n + l.unratedMiles, 0)),
    expensesCents: lines.reduce((n, l) => n + l.expensesCents, 0),
  };
}

const periodQuery = (tx: Tx) =>
  tx
    .select({ p: payPeriods, exportedByName: staff.name, exportedOn: dayOf(payPeriods.exportedAt) })
    .from(payPeriods)
    .leftJoin(staff, eq(staff.id, payPeriods.exportedBy));

async function linesFor(tx: Tx, p: PeriodRow): Promise<PayLine[]> {
  return p.status === "exported" ? storedLines(tx, p.id) : linesOf(await unpaidWork(tx, p.endsOn), p.startsOn);
}

/** The agency's today (D-26): pay periods and a visit's service date are on the agency's calendar. */
async function agencyToday(tx: Tx): Promise<string> {
  const [row] = await tx.execute<{ d: string }>(sql`select current_date::text as d`);
  return row!.d;
}

/** PAY-01 (D-108): what in the period's dates still waits for a decision, the facts behind "Before you export". */
async function checksFor(tx: Tx, p: { startsOn: string; endsOn: string }): Promise<PayChecks> {
  const [waiting] = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from app.visits v
    where v.pay_period_id is null
      and v.status not in ('cancelled', 'scheduled', ${paid})
      and v.scheduled_start::date between ${p.startsOn}::date and ${p.endsOn}::date`);
  // Sessions checked into and never ended wait too.
  const [open] = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from app.facility_sessions fs
    where fs.status = 'in_progress'
      and fs.scheduled_start::date between ${p.startsOn}::date and ${p.endsOn}::date`);
  // TIME-04: time outside visits in the period still waiting for a decision, or sent back to fix.
  const [time] = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from app.time_entries t
    where t.status <> 'approved'
      and t.starts_at::date between ${p.startsOn}::date and ${p.endsOn}::date`);
  // PTO-05: time off asked for in the period and not decided yet.
  const [off] = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from app.time_off t
    where t.status = 'requested'
      and t.first_day <= ${p.endsOn}::date and t.last_day >= ${p.startsOn}::date`);
  return { waiting: waiting!.n, openSessions: open!.n, waitingTime: time!.n, waitingTimeOff: off!.n };
}

/**
 * PAY-01 (D-108): once the agency has a period, the ones after it are made for
 * it, each starting the day after the last one ends and as long as it, up to
 * the one that holds today. Two reads at once can't make a period twice: they
 * take turns. Each made period is audited, marked auto, with no maker kept on the row.
 */
async function makePeriods(tx: Tx, c: Context<Env>, today: string): Promise<void> {
  let locked = false;
  for (let made = 0; made < MAX_MADE; made++) {
    const [last] = await tx.select({ startsOn: payPeriods.startsOn, endsOn: payPeriods.endsOn }).from(payPeriods).orderBy(desc(payPeriods.endsOn)).limit(1);
    if (!last || last.endsOn >= today) return;
    // The overlap rule can't see a period another request has not saved yet, so the makers take turns, then look again.
    if (!locked) {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${c.var.tenantId}::text || ':pay_periods'))`);
      locked = true;
      made--;
      continue;
    }
    const [next] = await tx.execute<{ s: string; e: string }>(
      sql`select (${last.endsOn}::date + 1)::text as s, (${last.endsOn}::date + (${last.endsOn}::date - ${last.startsOn}::date) + 1)::text as e`,
    );
    const row = { startsOn: next!.s, endsOn: next!.e };
    const [added] = await tx.insert(payPeriods).values(row).onConflictDoNothing().returning({ id: payPeriods.id });
    if (!added) return;
    await tx.insert(auditEvents).values(audit(c, "create", "pay_period", added.id, null, { ...row, auto: true }));
  }
}

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** The person on a line as the payroll system knows them. */
export interface PayPerson {
  email: string;
  payrollId: string | null;
}

export type PayFileRules = Pick<AgencyRules, "payrollLayout" | "payrollMileageCode" | "payrollExpenseCode">;

const csvOf = (rows: (string | number)[][]) => `${BOM}${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;

/**
 * PAY-01 (Q-09): the payroll file. "detail" is one row a person, day and pay
 * code. "earnings" is one row a person and earning code for the period: hours
 * on each pay code, then mileage and expenses as amounts under the agency's codes.
 */
export function payrollCsv(p: PayPeriodSummary, lines: PayLine[], people: Map<string, PayPerson>, rules: PayFileRules): string {
  const who = (id: string) => people.get(id) ?? { email: "", payrollId: null };
  if (rules.payrollLayout === "detail") {
    return csvOf([
      ["Period start", "Period end", "Employee ID", "Employee", "Employee email", "Date", "Pay code", "Visits", "Hours", "Miles", "Mileage amount", "Expenses amount", "Late correction"],
      ...lines.map((l) => [
        p.startsOn, p.endsOn, who(l.staff.id).payrollId ?? "", l.staff.name, who(l.staff.id).email, l.day, l.payCode, l.visits,
        l.hours.toFixed(2), l.miles.toFixed(1), dollars(l.mileageCents), dollars(l.expensesCents), l.late ? "Yes" : "No",
      ]),
    ]);
  }
  const byPerson = new Map<string, { name: string; hours: Map<string, number>; miles: number; mileageCents: number; expensesCents: number }>();
  for (const l of lines) {
    const t = byPerson.get(l.staff.id) ?? { name: l.staff.name, hours: new Map<string, number>(), miles: 0, mileageCents: 0, expensesCents: 0 };
    t.hours.set(l.payCode, (t.hours.get(l.payCode) ?? 0) + l.hours);
    t.miles += l.miles;
    t.mileageCents += l.mileageCents;
    t.expensesCents += l.expensesCents;
    byPerson.set(l.staff.id, t);
  }
  const rows: (string | number)[][] = [["Employee ID", "Employee", "Employee email", "Earning code", "Hours", "Miles", "Amount", "Period start", "Period end"]];
  for (const [id, t] of [...byPerson].sort((a, b) => a[1].name.localeCompare(b[1].name))) {
    const person = [who(id).payrollId ?? "", t.name, who(id).email];
    for (const [code, hours] of [...t.hours].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (hours > 0) rows.push([...person, code, hours.toFixed(2), "", "", p.startsOn, p.endsOn]);
    }
    if (t.mileageCents > 0) rows.push([...person, rules.payrollMileageCode, "", t.miles.toFixed(1), dollars(t.mileageCents), p.startsOn, p.endsOn]);
    if (t.expensesCents > 0) rows.push([...person, rules.payrollExpenseCode, "", "", dollars(t.expensesCents), p.startsOn, p.endsOn]);
  }
  return csvOf(rows);
}

function parsePeriod(body: unknown): PayPeriodInput | string {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const startsOn = typeof b.startsOn === "string" ? b.startsOn : "";
  const endsOn = typeof b.endsOn === "string" ? b.endsOn : "";
  if (!DAY.test(startsOn) || Number.isNaN(Date.parse(startsOn))) return "Enter the first day of the period";
  if (!DAY.test(endsOn) || Number.isNaN(Date.parse(endsOn))) return "Enter the last day of the period";
  const days = (Date.parse(endsOn) - Date.parse(startsOn)) / 86_400_000 + 1;
  if (days < 1) return "The last day must be on or after the first day";
  if (days > MAX_DAYS) return `A pay period can be at most ${MAX_DAYS} days`;
  return { startsOn, endsOn };
}

export function payrollRoutes(db: Db, pusher: PayrollPusher | null = null) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  /** PAY-03: the provider, only for an agency with the payroll_direct switch on. */
  const directFor = async (c: Context<Env>) => (pusher && tenantFlagOn(await tenantFlags(db, c.var.tenantId), "payroll_direct") ? pusher : null);

  r.get("/payroll", async (c) => {
    const body = await inTenant(c, async (tx): Promise<PayrollOverview> => {
      const today = await agencyToday(tx);
      await makePeriods(tx, c, today);
      const rows = await periodQuery(tx).orderBy(desc(payPeriods.startsOn));
      const periods: PayPeriodSummary[] = [];
      let toExport: PayrollOverview["toExport"] = null;
      for (const { p, exportedByName, exportedOn } of rows) {
        const row = { ...p, exportedByName, exportedOn };
        const lines = await linesFor(tx, row);
        const summary = summaryOf(row, lines);
        periods.push(summary);
        // Newest first, so the last open period that has ended is the oldest one: export that first.
        if (p.status === "open" && p.endsOn < today) toExport = { ...summary, ...(await checksFor(tx, p)), late: lines.filter((l) => l.late).length };
      }
      const last = rows[0]?.p;
      const [next] = last
        ? await tx.execute<{ s: string; e: string }>(
            sql`select (${last.endsOn}::date + 1)::text as s, (${last.endsOn}::date + (${last.endsOn}::date - ${last.startsOn}::date) + 1)::text as e`,
          )
        : await tx.execute<{ s: string; e: string }>(sql`select (${today}::date - ${FIRST_DAYS}::int)::text as s, (${today}::date - 1)::text as e`);
      await tx.insert(auditEvents).values(audit(c, "view", "pay_period", null, null, { list: "periods", count: periods.length }));
      return { periods, toExport, next: { startsOn: next!.s, endsOn: next!.e }, today };
    });
    return c.json(body);
  });

  r.post("/payroll", async (c) => {
    const input = parsePeriod(await c.req.json().catch(() => null));
    if (typeof input === "string") return fail(c, 400, "VALIDATION", input);
    try {
      const id = await inTenant(c, async (tx) => {
        const [made] = await tx.insert(payPeriods).values({ ...input, createdBy: c.var.userId }).returning({ id: payPeriods.id });
        await tx.insert(auditEvents).values(audit(c, "create", "pay_period", made!.id, null, input));
        return made!.id;
      });
      return c.json(await inTenant(c, (tx) => detail(tx, id)), 201);
    } catch (e) {
      if (pgCode(e) === "23P01") return fail(c, 400, "OVERLAP", "These dates overlap another pay period. Start the day after the last one ends");
      throw e;
    }
  });

  async function detail(tx: Tx, id: string, direct: PayrollPusher | null = null): Promise<PayPeriodDetail | null> {
    const [row] = await periodQuery(tx).where(eq(payPeriods.id, id));
    if (!row) return null;
    const p = { ...row.p, exportedByName: row.exportedByName, exportedOn: row.exportedOn };
    const lines = await linesFor(tx, p);
    const checks = await checksFor(tx, p);
    const [push] = await tx
      .select({ on: dayOf(payrollPushes.pushedAt), byId: payrollPushes.pushedBy, byName: staff.name, provider: payrollPushes.provider, reference: payrollPushes.reference })
      .from(payrollPushes)
      .leftJoin(staff, eq(staff.id, payrollPushes.pushedBy))
      .where(eq(payrollPushes.payPeriodId, id));
    return {
      ...summaryOf(p, lines),
      lines,
      ...checks,
      today: await agencyToday(tx),
      direct: direct ? { provider: direct.name } : null,
      pushed: push ? { on: push.on!, by: push.byId && push.byName ? { id: push.byId, name: push.byName } : null, provider: push.provider, reference: push.reference } : null,
    };
  }

  r.get("/payroll/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const direct = await directFor(c);
    const body = await inTenant(c, async (tx) => {
      const d = await detail(tx, id, direct);
      if (d) await tx.insert(auditEvents).values(audit(c, "view", "pay_period", id, null, { lines: d.lines.length }));
      return d;
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // PAY-02: snapshot the lines, stamp the visits, lock the period. One transaction.
  r.post("/payroll/:id/export", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const direct = await directFor(c);
    const out = await inTenant(c, async (tx): Promise<PayPeriodDetail | string | null> => {
      const [p] = await tx.select().from(payPeriods).where(eq(payPeriods.id, id)).for("update");
      if (!p) return null;
      if (p.status === "exported") return "This pay period was already exported";
      const today = await agencyToday(tx);
      if (p.endsOn >= today) return "Export a pay period once it has ended, so every visit in it can be approved first";
      const items = await unpaidWork(tx, p.endsOn);
      const lines = linesOf(items, p.startsOn);
      const unrated = round1(lines.reduce((n, l) => n + l.unratedMiles, 0));
      if (unrated > 0) return `${unrated.toFixed(1)} miles in this period have no mileage rate, so they would not be paid. Set the rate in Settings › Mileage, then export`;
      if (lines.length) {
        await tx.insert(payExportLines).values(
          lines.map((l) => ({
            payPeriodId: id,
            staffId: l.staff.id,
            day: l.day,
            payCode: l.payCode,
            visits: l.visits,
            hours: l.hours,
            miles: l.miles,
            mileageCents: l.mileageCents,
            expensesCents: l.expensesCents,
            late: l.late,
          })),
        );
        const visitIds = items.filter((v) => v.kind === "visit").map((v) => v.visitId);
        const sessionIds = items.filter((v) => v.kind === "session").map((v) => v.visitId);
        if (visitIds.length) await tx.update(visits).set({ payPeriodId: id }).where(inArray(visits.id, visitIds));
        if (sessionIds.length) await tx.update(facilitySessions).set({ payPeriodId: id }).where(inArray(facilitySessions.id, sessionIds));
        const timeIds = items.filter((v) => v.kind === "time").map((v) => v.visitId);
        if (timeIds.length) await tx.update(timeEntries).set({ payPeriodId: id }).where(inArray(timeEntries.id, timeIds));
        // PTO-05: each paid day of time off, once.
        const offDays = items.filter((v) => v.kind === "time_off");
        if (offDays.length) await tx.insert(timeOffPaid).values(offDays.map((v) => ({ timeOffId: v.visitId, day: v.day, payPeriodId: id, hours: round2(v.hours) })));
      }
      await tx.update(payPeriods).set({ status: "exported", exportedAt: sql`now()`, exportedBy: c.var.userId }).where(eq(payPeriods.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "pay_period", id, null, { status: "exported", lines: lines.length, visits: items.filter((v) => v.kind === "visit").length, sessions: items.filter((v) => v.kind === "session").length, time: items.filter((v) => v.kind === "time").length, timeOff: items.filter((v) => v.kind === "time_off").length }));
      return detail(tx, id, direct);
    });
    if (out === null) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (typeof out === "string") return fail(c, 400, "PAY_PERIOD", out);
    return c.json(out);
  });

  r.get("/payroll/:id/file", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      const d = await detail(tx, id);
      if (!d || d.status !== "exported") return d;
      const ids = [...new Set(d.lines.map((l) => l.staff.id))];
      const people = ids.length ? await tx.select({ id: staff.id, email: staff.email, payrollId: staff.payrollId }).from(staff).where(inArray(staff.id, ids)) : [];
      const rules = await agencyRules(tx);
      await tx.insert(auditEvents).values(audit(c, "export", "pay_period", id, null, { lines: d.lines.length, format: "csv", layout: rules.payrollLayout }));
      return { d, csv: payrollCsv(d, d.lines, new Map(people.map((x) => [x.id, x])), rules) };
    });
    if (!out) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (!("csv" in out)) return fail(c, 400, "PAY_PERIOD", "Export the pay period first. The file is made from the locked lines");
    return new Response(out.csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="payroll-${out.d.startsOn}-to-${out.d.endsOn}.csv"`,
      },
    });
  });

  // PAY-03 (payroll_direct add-on): send an exported period straight to the
  // provider, once. Everyone on it needs a payroll ID first. The provider is
  // called outside the transaction; the send is kept only when it was taken.
  r.post("/payroll/:id/push", async (c) => {
    const id = c.req.param("id");
    const direct = await directFor(c);
    if (!direct || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const ready = await inTenant(c, async (tx) => {
      const d = await detail(tx, id, direct);
      if (!d) return null;
      if (d.status !== "exported") return "Export and lock the pay period first. The provider gets the locked lines";
      if (d.pushed) return `This pay period was already sent to ${d.pushed.provider}`;
      if (!d.lines.length) return "This pay period has no lines to send";
      const ids = [...new Set(d.lines.map((l) => l.staff.id))];
      const people = new Map((await tx.select({ id: staff.id, email: staff.email, payrollId: staff.payrollId }).from(staff).where(inArray(staff.id, ids))).map((x) => [x.id, x]));
      const missing = ids.filter((s) => !people.get(s)?.payrollId).length;
      if (missing) return `${missing === 1 ? "1 person on this period has" : `${missing} people on this period have`} no payroll ID. Add it on their staff page, then send again`;
      const rules = await agencyRules(tx);
      return {
        periodId: d.id,
        startsOn: d.startsOn,
        endsOn: d.endsOn,
        mileageCode: rules.payrollMileageCode,
        expenseCode: rules.payrollExpenseCode,
        lines: d.lines.map((l) => {
          const who = people.get(l.staff.id)!;
          return { payrollId: who.payrollId!, email: who.email, day: l.day, payCode: l.payCode, hours: l.hours, miles: l.miles, mileageCents: l.mileageCents, expensesCents: l.expensesCents, late: l.late };
        }),
      };
    });
    if (ready === null) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    if (typeof ready === "string") return fail(c, 400, "PAY_PERIOD", ready);
    let reference: string;
    try {
      ({ reference } = await withSpan("payroll push", () => direct.push(ready)));
    } catch {
      return fail(c, 503, "PAYROLL_FAILED", `${direct.name} did not take the pay period. Nothing was sent. Try again later, or download the CSV`);
    }
    try {
      const body = await inTenant(c, async (tx) => {
        await tx.insert(payrollPushes).values({ payPeriodId: id, provider: direct.name, reference: reference.slice(0, 200), lines: ready.lines.length, pushedBy: c.var.userId });
        await tx.insert(auditEvents).values(audit(c, "export", "pay_period", id, null, { format: "direct", provider: direct.name, lines: ready.lines.length }));
        return detail(tx, id, direct);
      });
      return c.json(body);
    } catch (e) {
      // Two sends at once: the provider took the period once (its key is the period); the first one is kept.
      if (pgCode(e) === "23505") return fail(c, 400, "PAY_PERIOD", `This pay period was already sent to ${direct.name}`);
      throw e;
    }
  });

  // An open period made by mistake. An exported one is locked (the database refuses).
  r.delete("/payroll/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    try {
      const gone = await inTenant(c, async (tx) => {
        const removed = await tx.delete(payPeriods).where(eq(payPeriods.id, id)).returning({ id: payPeriods.id });
        if (removed.length) await tx.insert(auditEvents).values(audit(c, "update", "pay_period", id, null, { status: "removed" }));
        return removed.length > 0;
      });
      return gone ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
    } catch (e) {
      if (pgCode(e) === "42501") return fail(c, 400, "PAY_PERIOD", "An exported pay period is locked");
      throw e;
    }
  });

  return r;
}
