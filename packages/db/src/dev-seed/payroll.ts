// Local development only: two-week pay periods (PAY-01, PAY-02). The two
// oldest are exported and the newest is open, so the payroll screens and the
// payroll file have lines to show. Exporting works the way the API does it
// (apps/api/src/payroll.ts): approved visits and done facility sessions not yet
// paid are grouped per person, day and pay code, the lines are kept, and the
// work is stamped with the period. A few visits approved after the first export
// go to the second as late lines.
import { asc, eq, inArray, sql } from "drizzle-orm";
import { sessionPayCode, VISIT_PAYABLE_STATUSES, type PrivatePayService } from "@tendline/contracts";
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
}

/** Approved visits and done sessions not yet paid, on or before a day and not before the first period. */
async function unpaid(tx: Tx, endsOn: string): Promise<Work[]> {
  const v = await tx.execute<{ id: string; staff_id: string; day: string; pay_code: string; minutes: string }>(sql`
    select v.id, v.staff_id, v.scheduled_start::date::text as day,
      vs.service_code || coalesce('-' || vs.sub_code, '') as pay_code,
      extract(epoch from (v.check_out_at - v.check_in_at)) / 60 as minutes
    from app.visits v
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
    ...v.map((r) => ({ kind: "visit" as const, id: r.id, staffId: r.staff_id, day: r.day, payCode: r.pay_code, minutes: Number(r.minutes) })),
    ...s.map((r) => ({ kind: "session" as const, id: r.id, staffId: r.staff_id, day: r.day, payCode: sessionPayCode(r.service as PrivatePayService), minutes: Number(r.minutes) })),
  ];
}

/** Keeps the lines of a period, stamps its work and locks it. */
async function exportPeriod(tx: Tx, period: { id: string; startsOn: string; endsOn: string }, work: Work[], by: string | null): Promise<number> {
  const lines = new Map<string, typeof payExportLines.$inferInsert & { hours: number; visits: number }>();
  for (const w of work) {
    const key = `${w.staffId}|${w.day}|${w.payCode}`;
    const line = lines.get(key) ?? { payPeriodId: period.id, staffId: w.staffId, day: w.day, payCode: w.payCode, visits: 0, hours: 0, late: w.day < period.startsOn };
    line.visits += 1;
    line.hours += Math.max(0, w.minutes) / 60;
    lines.set(key, line);
  }
  const rows = [...lines.values()].map((l) => ({ ...l, hours: Math.round(l.hours * 100) / 100 }));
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
