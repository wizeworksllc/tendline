// Local development only: two-week pay periods (PAY-01, PAY-02). The two
// oldest are exported and the newest is open, so the payroll screens and the
// payroll file have lines to show. Exporting works the way the API does it
// (apps/api/src/payroll.ts): approved visits and done facility sessions not yet
// paid are grouped per person, day and pay code, the lines are kept, and the
// work is stamped with the period. A few visits approved after the first export
// go to the second as late lines. Each done visit has a made-up trip (EXP-01,
// fillTrips, run first), so the periods show miles and mileage the way real
// check-outs make them.
import { asc, eq, inArray, sql } from "drizzle-orm";
import { sessionPayCode, VISIT_PAYABLE_STATUSES, type PrivatePayService } from "@tendline/contracts";
import { mileageCents } from "@tendline/domain";
import type { Tx } from "../client.ts";
import { facilitySessions, payExportLines, payPeriods, staff, visits } from "../schema.ts";
import { OWNER_LOGIN } from "./names.ts";

/** Days in a period, and where the newest one ends, counted back from today. */
const LENGTH = 14;
const NEWEST_ENDS = 3;
/** Visits approved late: left out of the first export, so the second pays them as late lines. */
const LATE = 3;

interface Work {
  kind: "visit" | "session";
  id: string;
  staffId: string;
  day: string;
  payCode: string;
  minutes: number;
  miles: number;
  /** The trip's rate in thousandths of a dollar; null with no rate. */
  rate: number | null;
}

/**
 * EXP-01: a made-up trip to each done visit that has none, as check-out makes
 * one, from the oldest pay period on (or the last 60 days before there is one).
 * The first visit of a person's day starts at home; later ones start at the
 * visit before. Miles are 2.0 to 19.9 and the same on every run.
 *
 * Runs on every seed, so an agency seeded before visits had trips gets them
 * too. It only adds a trip where a visit has none; a trip that exists stays.
 */
export async function fillTrips(tx: Tx): Promise<number> {
  // The made-up rates the seed gives every agency (seed.ts adds them later only when none exist).
  // The first starts early enough to cover the oldest period, even in January.
  await tx.execute(sql`insert into app.mileage_rates (rate_mills, effective_from)
    select * from (values (700, date_trunc('year', current_date - 60)::date), (725, (date_trunc('year', current_date) + interval '1 year')::date)) v
    where not exists (select 1 from app.mileage_rates)`);
  const made = await tx.execute(sql`
    insert into app.trips (visit_id, from_kind, from_visit_id, road_miles, estimated, calculated_miles, claimed_miles, rate_mills)
    select x.id, case when x.prev is null then 'home' else 'visit' end, x.prev, x.miles, true, x.miles, x.miles,
      (select mr.rate_mills from app.mileage_rates mr where mr.effective_from <= x.day order by mr.effective_from desc limit 1)
    from (
      select v.id, v.scheduled_start::date as day,
        lag(v.id) over (partition by v.staff_id, v.scheduled_start::date order by v.scheduled_start) as prev,
        (2 + (abs(hashtext(v.id::text)) % 180) / 10.0)::numeric(6, 1) as miles
      from app.visits v
      where v.check_in_at is not null and v.check_out_at is not null
        and v.scheduled_start::date between coalesce((select min(pp.starts_on) from app.pay_periods pp), current_date - 60) and current_date
    ) x
    where not exists (select 1 from app.trips t where t.visit_id = x.id)
    returning id`);
  return made.length;
}

/**
 * PAY-01: exported lines that pay no miles although their visits now have
 * trips (an agency seeded before visits had trips) get the miles and mileage
 * those trips pay, as an export would have counted them. Lines that already
 * have miles stay as they are. The app login may not change exported lines,
 * so this takes the owner login, inside the agency (withTenant). On Azure the
 * owner bypasses row-level security, so every table names the agency itself.
 */
export async function fillPaidMiles(tx: Tx): Promise<number> {
  const fixed = await tx.execute(sql`
    update app.pay_export_lines l set miles = m.miles, mileage_cents = m.cents
    from (
      select l2.id, sum(t.claimed_miles) as miles, sum(coalesce(round(t.claimed_miles * t.rate_mills / 10.0), 0))::int as cents
      from app.pay_export_lines l2
      join app.visits v on v.tenant_id = l2.tenant_id and v.pay_period_id = l2.pay_period_id and v.staff_id = l2.staff_id and v.scheduled_start::date = l2.day
      join app.authorizations a on a.tenant_id = v.tenant_id and a.id = v.authorization_id
      join app.vendor_services vs on vs.tenant_id = a.tenant_id and vs.id = a.vendor_service_id and vs.service_code || coalesce('-' || vs.sub_code, '') = l2.pay_code
      join app.trips t on t.tenant_id = v.tenant_id and t.visit_id = v.id
      where l2.tenant_id = app.current_tenant_id() and l2.miles = 0 and l2.mileage_cents = 0
      group by l2.id
    ) m
    where l.tenant_id = app.current_tenant_id() and l.id = m.id
    returning l.id`);
  return fixed.length;
}

/** Approved visits and done sessions not yet paid, on or before a day and not before the first period. */
async function unpaid(tx: Tx, endsOn: string): Promise<Work[]> {
  const v = await tx.execute<{ id: string; staff_id: string; day: string; pay_code: string; minutes: string; miles: string | null; rate: number | null }>(sql`
    select v.id, v.staff_id, v.scheduled_start::date::text as day,
      vs.service_code || coalesce('-' || vs.sub_code, '') as pay_code,
      extract(epoch from (v.check_out_at - v.check_in_at)) / 60 as minutes,
      t.claimed_miles as miles, t.rate_mills as rate
    from app.visits v
    left join app.trips t on t.visit_id = v.id
    join app.authorizations a on a.id = v.authorization_id
    join app.vendor_services vs on vs.id = a.vendor_service_id
    where v.status in (${sql.join(VISIT_PAYABLE_STATUSES.map((st) => sql`${st}`), sql`, `)}) and v.pay_period_id is null
      and v.check_in_at is not null and v.check_out_at is not null
      and v.scheduled_start::date <= ${endsOn}::date
      and v.scheduled_start::date >= (select min(pp.starts_on) from app.pay_periods pp)
    order by v.scheduled_start`);
  const s = await tx.execute<{ id: string; staff_id: string; day: string; service: string; minutes: string }>(sql`
    select fs.id, fs.staff_id, fs.scheduled_start::date::text as day, fs.service,
      extract(epoch from (fs.check_out_at - fs.check_in_at)) / 60 as minutes
    from app.facility_sessions fs
    where fs.status = 'done' and fs.pay_period_id is null
      and fs.check_in_at is not null and fs.check_out_at is not null
      and fs.scheduled_start::date <= ${endsOn}::date
      and fs.scheduled_start::date >= (select min(pp.starts_on) from app.pay_periods pp)`);
  return [
    ...v.map((r) => ({ kind: "visit" as const, id: r.id, staffId: r.staff_id, day: r.day, payCode: r.pay_code, minutes: Number(r.minutes), miles: Number(r.miles ?? 0), rate: r.rate })),
    ...s.map((r) => ({ kind: "session" as const, id: r.id, staffId: r.staff_id, day: r.day, payCode: sessionPayCode(r.service as PrivatePayService), minutes: Number(r.minutes), miles: 0, rate: null })),
  ];
}

/** Keeps the lines of a period, stamps its work and locks it. */
async function exportPeriod(tx: Tx, period: { id: string; startsOn: string; endsOn: string }, work: Work[], by: string | null): Promise<number> {
  const lines = new Map<string, typeof payExportLines.$inferInsert & { hours: number; visits: number; miles: number; mileageCents: number }>();
  for (const w of work) {
    const key = `${w.staffId}|${w.day}|${w.payCode}`;
    const line = lines.get(key) ?? { payPeriodId: period.id, staffId: w.staffId, day: w.day, payCode: w.payCode, visits: 0, hours: 0, miles: 0, mileageCents: 0, late: w.day < period.startsOn };
    line.visits += 1;
    line.hours += Math.max(0, w.minutes) / 60;
    // As the API pays it (apps/api/src/payroll.ts): miles at the trip's rate.
    line.miles += w.miles;
    if (w.rate !== null) line.mileageCents += mileageCents(w.miles, w.rate);
    lines.set(key, line);
  }
  const rows = [...lines.values()].map((l) => ({ ...l, hours: Math.round(l.hours * 100) / 100, miles: Math.round(l.miles * 10) / 10 }));
  for (let i = 0; i < rows.length; i += 200) await tx.insert(payExportLines).values(rows.slice(i, i + 200));
  const visitIds = work.filter((w) => w.kind === "visit").map((w) => w.id);
  const sessionIds = work.filter((w) => w.kind === "session").map((w) => w.id);
  for (let i = 0; i < visitIds.length; i += 500) await tx.update(visits).set({ payPeriodId: period.id }).where(inArray(visits.id, visitIds.slice(i, i + 500)));
  if (sessionIds.length) await tx.update(facilitySessions).set({ payPeriodId: period.id }).where(inArray(facilitySessions.id, sessionIds));
  await tx
    .update(payPeriods)
    .set({ status: "exported", exportedAt: sql`(${period.endsOn}::date + 2 + time '11:15')::timestamptz`, exportedBy: by })
    .where(eq(payPeriods.id, period.id));
  return rows.length;
}

export async function seedPayroll(tx: Tx): Promise<number> {
  const [had] = await tx.select({ id: payPeriods.id }).from(payPeriods).limit(1);
  if (had) return 0;
  const [owner] = await tx.select({ id: staff.id }).from(staff).where(eq(staff.name, OWNER_LOGIN));
  const [ops] = await tx.select({ id: staff.id }).from(staff).where(sql`'operations' = any(${staff.roles}) and ${staff.active}`).limit(1);
  const by = ops?.id ?? owner?.id ?? null;

  // Payroll IDs as the payroll system knows each person, for the payroll file.
  const people = await tx.select({ id: staff.id }).from(staff).where(sql`${staff.payrollId} is null`).orderBy(asc(staff.name));
  for (const [i, p] of people.entries()) await tx.update(staff).set({ payrollId: `E${String(1040 + i * 7).padStart(5, "0")}` }).where(eq(staff.id, p.id));

  const periods = [];
  for (let n = 2; n >= 0; n--) {
    const ends = NEWEST_ENDS + n * LENGTH;
    const [p] = await tx
      .insert(payPeriods)
      .values({ startsOn: sql`current_date - ${ends + LENGTH - 1}::int`, endsOn: sql`current_date - ${ends}::int`, createdBy: by, createdAt: sql`(current_date - ${ends - 1}::int + time '09:00')::timestamptz` })
      .returning({ id: payPeriods.id, startsOn: payPeriods.startsOn, endsOn: payPeriods.endsOn });
    periods.push(p!);
  }
  const [first, second] = periods;
  const firstWork = await unpaid(tx, first!.endsOn);
  // The last few visits of the first period were approved after it was exported.
  const late = new Set(firstWork.filter((w) => w.kind === "visit").slice(-LATE).map((w) => w.id));
  let lines = await exportPeriod(tx, first!, firstWork.filter((w) => !late.has(w.id)), by);
  lines += await exportPeriod(tx, second!, await unpaid(tx, second!.endsOn), by);
  return lines;
}
