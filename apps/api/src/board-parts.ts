// D-173: the parts of Today's numbers that the office and a consultant both
// have: the large chart, the month against its target, and the busy hours. The
// hours are counted as the Hours report counts them (DASH-04), on the agency's
// calendar. `people` narrows them to these staff; null is everyone the reader's
// row-level security shows.
import { sql, type SQL } from "drizzle-orm";
import { BOOKABLE_ROLES, type BoardBusy, type BoardMetric, type BoardMonth, type BoardRange, type BoardSeries, type BoardTrend } from "@tendline/contracts";
import { nextMonth } from "@tendline/domain";
import { worksheetFor, type Tx } from "@tendline/db";
import { agencyRules } from "./holidays.ts";
import { HAPPENED } from "./reports.ts";
import { addDays } from "./time.ts";

export type People = readonly string[] | null;

const round1 = (n: number) => Math.round(n * 10) / 10;
const uuids = (ids: readonly string[]) => sql`${sql.param(`{${ids.join(",")}}`)}::uuid[]`;
export const byPeople = (col: SQL, people: People) => (people ? sql`${col} = any (${uuids(people)})` : sql`true`);
const texts = (xs: readonly string[]) => sql`${sql.param(`{${xs.join(",")}}`)}::text[]`;
/** Local midnight on an agency day. */
const midnight = (day: string) => sql`(${day}::date)::timestamp::timestamptz`;

/** Visits that took place and facility sessions that were done: who, when, how long. */
const work = (people: People) => sql`(
  select v.staff_id, coalesce(v.check_in_at, v.scheduled_start) as at, true as visit,
    extract(epoch from coalesce(v.check_out_at - v.check_in_at, v.scheduled_end - v.scheduled_start)) / 3600 as hours,
    coalesce(v.check_in_at, v.scheduled_start) as starts, coalesce(v.check_out_at, v.scheduled_end) as ends
  from app.visits v where v.status = any (${texts(HAPPENED)}) and ${byPeople(sql`v.staff_id`, people)}
  union all
  select s.staff_id, coalesce(s.check_in_at, s.scheduled_start), false,
    extract(epoch from coalesce(s.check_out_at - s.check_in_at, s.scheduled_end - s.scheduled_start)) / 3600,
    coalesce(s.check_in_at, s.scheduled_start), coalesce(s.check_out_at, s.scheduled_end)
  from app.facility_sessions s where s.status = 'done' and ${byPeople(sql`s.staff_id`, people)}
)`;

/** Each point of the chart covers this many days: a week for the year, else one. */
const stepOf = (range: BoardRange) => (range > 28 ? 7 : 1);

/** The range's days up to yesterday, after the same number of days just before it. */
export function boardDays(today: string, range: BoardRange) {
  const step = stepOf(range);
  const points = range / step;
  const from = addDays(today, -2 * range);
  const all = Array.from({ length: 2 * points }, (_, i) => addDays(from, i * step));
  return { step, points, from, daysBefore: all.slice(0, points), days: all.slice(points) };
}
type Days = ReturnType<typeof boardDays>;

/** A sum for each point, by its place in the two ranges, cut into the range before and this one. */
function summed(metric: BoardMetric, d: Days, by: Map<number, number>, round: (n: number) => number): BoardSeries {
  const at = (i: number) => round(by.get(i) ?? 0);
  const run = (from: number) => Array.from({ length: d.points }, (_, i) => at(from + i));
  const total = (from: number) => round(Array.from({ length: d.points }, (_, i) => by.get(from + i) ?? 0).reduce((a, b) => a + b, 0));
  return { metric, now: run(d.points), before: run(0), total: total(d.points), totalBefore: total(0) };
}

/** VISIT-09: the share of service logs sent in time after check-out (the agency's own rule), by the day of the check-out. One that still has time is not counted yet. */
async function logsOnTime(tx: Tx, d: Days, today: string, people: People): Promise<BoardSeries> {
  const { submitOverdueHours } = await agencyRules(tx);
  // Sending again after a fix moves submitted_at, so a log answered in time also counts as sent in time.
  const rows = await tx.execute<{ i: number; n: number; good: number }>(sql`
    select ((v.check_out_at::date - ${d.from}::date) / ${d.step}::int)::int as i, count(*)::int as n,
      count(*) filter (where v.submitted_at <= v.check_out_at + ${submitOverdueHours}::int * interval '1 hour'
        or exists (select 1 from app.approvals a where a.visit_id = v.id and a.decision = 'sent_back' and a.decided_at <= v.check_out_at + ${submitOverdueHours}::int * interval '1 hour'))::int as good
    from app.visits v
    where v.status not in ('scheduled', 'cancelled', 'missed') and v.check_out_at >= ${midnight(d.from)} and v.check_out_at < ${midnight(today)}
      and (v.submitted_at is not null or v.status in ('in_progress', 'sent_back')) and ${byPeople(sql`v.staff_id`, people)}
      and (v.submitted_at is not null or v.check_out_at < now() - ${submitOverdueHours}::int * interval '1 hour')
    group by 1`);
  const by = new Map(rows.map((r) => [r.i, r]));
  const share = (from: number, n: number) => {
    const mine = Array.from({ length: n }, (_, i) => by.get(from + i)).filter((x) => x !== undefined);
    const all = mine.reduce((s, x) => s + x.n, 0);
    return all ? Math.round((mine.reduce((s, x) => s + x.good, 0) / all) * 100) : null;
  };
  const run = (from: number) => Array.from({ length: d.points }, (_, i) => share(from + i, 1));
  return { metric: "on_time", now: run(d.points), before: run(0), total: share(d.points, d.points), totalBefore: share(0, d.points) };
}

/** BILL-01: what the Regional Centers' worksheets bill for each day: the lines entered, and the live lines of a month not entered yet. In dollars. */
async function billed(tx: Tx, d: Days, today: string): Promise<BoardSeries> {
  const by = new Map<number, number>();
  const add = (day: string, cents: number) => {
    const i = Math.floor((Date.parse(day) - Date.parse(d.from)) / 86_400_000 / d.step);
    if (day >= d.from && day < today) by.set(i, (by.get(i) ?? 0) + cents / 100);
  };
  // A line keeps its units by day; its amount is shared out over them.
  const share = (l: { days: { day: string; units: number }[]; units: number; amountCents: number }) => {
    for (const x of l.days) if (l.units) add(x.day, (l.amountCents * x.units) / l.units);
  };
  const first = `${d.from.slice(0, 7)}-01`;
  const entered = await tx.execute<{ days: { day: string; units: number }[]; units: number; cents: number }>(sql`
    select l.days, l.units::float as units, l.amount_cents::float as cents from app.invoice_lines l join app.invoices i on i.id = l.invoice_id where i.month >= ${first}::date`);
  for (const l of entered) share({ days: l.days, units: l.units, amountCents: l.cents });
  const open = await tx.execute<{ center: string; month: string }>(sql`
    select distinct s.regional_center_id as center, to_char(coalesce(v.check_in_at, v.scheduled_start), 'YYYY-MM') as month
    from app.visits v join app.authorizations a on a.id = v.authorization_id join app.vendor_services s on s.id = a.vendor_service_id
    where v.status = 'approved' and v.invoice_line_id is null and coalesce(v.check_in_at, v.scheduled_start) >= ${midnight(first)} and coalesce(v.check_in_at, v.scheduled_start) < ${midnight(today)}
      and not exists (select 1 from app.invoices i where i.regional_center_id = s.regional_center_id and i.month = date_trunc('month', coalesce(v.check_in_at, v.scheduled_start))::date)`);
  for (const o of open) for (const l of (await worksheetFor(tx, o.center, o.month)).lines) share(l);
  return summed("billed", d, by, Math.round);
}

/** EXP-01: the miles claimed, by the day of the visit or session they went to. */
async function miles(tx: Tx, d: Days, today: string, people: People): Promise<BoardSeries> {
  const rows = await tx.execute<{ i: number; miles: number }>(sql`
    select ((x.at::date - ${d.from}::date) / ${d.step}::int)::int as i, sum(x.miles)::float as miles
    from (
      select coalesce(v.check_in_at, v.scheduled_start, s.check_in_at, s.scheduled_start) as at, coalesce(v.staff_id, s.staff_id) as staff_id, t.claimed_miles as miles
      from app.trips t left join app.visits v on v.id = t.visit_id left join app.facility_sessions s on s.id = t.session_id
      where coalesce(v.status, s.status) not in ('cancelled', 'missed')
    ) x
    where x.at >= ${midnight(d.from)} and x.at < ${midnight(today)} and ${byPeople(sql`x.staff_id`, people)}
    group by 1`);
  return summed("miles", d, new Map(rows.map((r) => [r.i, r.miles])), round1);
}

export async function trendOf(tx: Tx, today: string, range: BoardRange, people: People, metrics: readonly BoardMetric[]): Promise<BoardTrend> {
  const d = boardDays(today, range);
  const rows = await tx.execute<{ i: number; hours: number; visits: number }>(sql`
    select ((w.at::date - ${d.from}::date) / ${d.step}::int)::int as i, sum(w.hours)::float as hours, count(*) filter (where w.visit)::int as visits
    from ${work(people)} w where w.at >= ${midnight(d.from)} and w.at < ${midnight(today)} group by 1`);
  const series: BoardSeries[] = [];
  for (const m of metrics) {
    if (m === "hours") series.push(summed(m, d, new Map(rows.map((r) => [r.i, r.hours])), round1));
    if (m === "visits") series.push(summed(m, d, new Map(rows.map((r) => [r.i, r.visits])), Math.round));
    if (m === "on_time") series.push(await logsOnTime(tx, d, today, people));
    if (m === "billed") series.push(await billed(tx, d, today));
    if (m === "miles") series.push(await miles(tx, d, today, people));
  }
  return { range, days: d.days, daysBefore: d.daysBefore, series };
}

/** DASH-04, PLAT-07: the month by day: done to today, booked from today, and the target shared out over its working days. */
export async function monthOf(tx: Tx, today: string, people: People): Promise<BoardMonth> {
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const after = `${nextMonth(month)}-01`;
  const { holidaysLowerTargets } = await agencyRules(tx);
  const rows = await tx.execute<{ day: string; weekday: boolean; counted: boolean; done: number; booked: number }>(sql`
    select g.d::date::text as day, extract(isodow from g.d) < 6 as weekday,
      extract(isodow from g.d) < 6 and (not ${holidaysLowerTargets} or not exists (select 1 from app.holidays h where h.day = g.d::date)) as counted,
      coalesce((select sum(w.hours) from ${work(people)} w where w.at >= ${midnight(first)} and w.at < ${midnight(after)} and w.at::date = g.d::date), 0)::float as done,
      coalesce((select sum(extract(epoch from b.ends - b.starts) / 3600) from (
        select v.scheduled_start as starts, v.scheduled_end as ends from app.visits v where v.status in ('scheduled', 'in_progress') and ${byPeople(sql`v.staff_id`, people)}
        union all
        select s.scheduled_start, s.scheduled_end from app.facility_sessions s where s.status in ('scheduled', 'in_progress') and ${byPeople(sql`s.staff_id`, people)}
      ) b where g.d::date >= ${today}::date and b.starts >= ${midnight(today)} and b.starts < ${midnight(after)} and b.starts::date = g.d::date), 0)::float as booked
    from generate_series(${first}::date, ${after}::date - 1, interval '1 day') as g(d) order by 1`);
  const [target] = await tx.execute<{ hours: number }>(sql`
    select coalesce(sum(t.hours), 0)::float as hours from (
      select distinct on (h.staff_id) h.staff_id, h.hours from app.hour_targets h where h.starts_on <= ${first}::date order by h.staff_id, h.starts_on desc
    ) t join app.staff p on p.id = t.staff_id
    where p.active and p.roles && ${texts(BOOKABLE_ROLES)} and ${byPeople(sql`t.staff_id`, people)}`);
  const weekdays = rows.filter((r) => r.weekday).length;
  const done: number[] = [];
  const booked: number[] = [];
  const needed: number[] = [];
  let [sum, counted] = [0, 0];
  for (const r of rows) {
    if (r.day <= today) {
      sum += r.done;
      done.push(round1(sum));
    }
    if (r.day >= today) {
      sum += r.booked;
      booked.push(round1(sum));
    }
    counted += Number(r.counted);
    needed.push(round1((target!.hours * counted) / weekdays));
  }
  return { days: rows.map((r) => r.day), today, done, booked, needed: target!.hours > 0 ? needed : null };
}

const BUSY_WEEKS = 4;

/** When the work of the last four weeks happened, on the reader's clock. `count`: how many at once, on average, or in how many of the weeks. */
export async function busyOf(tx: Tx, today: string, people: People, count: "at_once" | "weeks"): Promise<BoardBusy> {
  const rows = await tx.execute<{ dow: number; hour: number; n: number; days: number }>(sql`
    select extract(isodow from x.h)::int as dow, extract(hour from x.h)::int as hour, count(*)::int as n, count(distinct x.h::date)::int as days
    from (
      select generate_series(date_trunc('hour', w.starts at time zone app.viewer_zone()), (w.ends at time zone app.viewer_zone()) - interval '1 minute', interval '1 hour') as h
      from ${work(people)} w where w.at >= ${midnight(addDays(today, -7 * BUSY_WEEKS))} and w.at < ${midnight(today)} and w.ends > w.starts and w.ends < w.starts + interval '1 day'
    ) x group by 1, 2`);
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const r of rows) grid[r.dow - 1]![r.hour] = count === "weeks" ? r.days : round1(r.n / BUSY_WEEKS);
  return { weeks: BUSY_WEEKS, grid };
}

/** How much of the month's needed time has passed by the end of today: its working days, or its days when there is no target to go by. */
export function shareOfMonth(m: BoardMonth): number {
  const passed = m.days.indexOf(m.today) + 1;
  const all = m.needed?.at(-1);
  return all ? m.needed![passed - 1]! / all : passed / m.days.length;
}
