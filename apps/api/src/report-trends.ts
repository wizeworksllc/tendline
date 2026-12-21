// The Reports home (DASH-01, D-106): every report as months of numbers, for a
// range of 3, 6 or 12 months and the same length of time before it. Each
// number is counted the way its report counts it, so a graph and its report
// agree. Counts and sums only: no client is named, and the read is audited with
// the range, never a name.
import { Hono, type Context } from "hono";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { auditEvents, authorizations, clients, crisisCalls, facilitySessions, referrals, staff, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { previousMonth } from "@tendline/domain";
import {
  BOOKABLE_ROLES,
  NO_REGION,
  roleCan,
  TREND_AHEAD_WEEKS,
  TREND_RANGES,
  type ReportLook,
  type ReportTrends,
  type TrendPair,
  type TrendRange,
  type TrendSpan,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, zoneOf } from "./http.ts";
import { agencyKinds, kindOut } from "./incidents.ts";
import { teamOf } from "./report-deadlines.ts";
import { HAPPENED, localToday, serviceAt, sessionAt, sessionHours, visitHours } from "./reports.ts";
import { requiredCredentials } from "./staff.ts";
import { settingsOf, supervisionState } from "./supervision.ts";

const round1 = (n: number) => Math.round(n * 10) / 10;
/** How many regions get a line of their own; any more are one line, "Other regions". */
const REGION_LINES = 5;
/** How far ahead an authorization ending counts as soon, in days (the Authorizations report's shortest choice). */
const SOON_DAYS = 30;
/** How many months back the incident kinds with a series of their own are chosen from, so their colors stay put when the range changes. */
const KIND_MONTHS = 24;

const back = (month: string, n: number) => {
  let m = month;
  for (let i = 0; i < n; i++) m = previousMonth(m);
  return m;
};
const daysIn = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
/** A run of `n` months ending with `last`, oldest first, to the day given. */
const spanOf = (last: string, n: number, to: string): TrendSpan => {
  const months = Array.from({ length: n }, (_, i) => back(last, n - 1 - i));
  return { months, from: `${months[0]}-01`, to };
};
const monthEnd = (month: string) => `${month}-${String(daysIn(month)).padStart(2, "0")}`;
/** The same day of another month, or that month's last day when it is shorter. */
const sameDay = (month: string, day: number) => `${month}-${String(Math.min(day, daysIn(month))).padStart(2, "0")}`;

/** The range and the time just before it, each ending on today's day of the month. */
export function trendSpans(today: string, range: TrendRange) {
  const current = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  const now = spanOf(current, range, today);
  const beforeLast = back(current, range);
  const before = spanOf(beforeLast, range, sameDay(beforeLast, day));
  // Billing counts ended months: the range ends with last month.
  const lastMonth = previousMonth(current);
  const billNow = spanOf(lastMonth, range, monthEnd(lastMonth));
  const billBeforeLast = back(lastMonth, range);
  const billBefore = spanOf(billBeforeLast, range, monthEnd(billBeforeLast));
  return { now, before, billNow, billBefore };
}

/** Each month's last day counted: the month's end, or the span's last day for its last month. */
const lastDays = (s: TrendSpan) => s.months.map((m, i) => (i === s.months.length - 1 ? s.to : monthEnd(m)));

const at = (day: string) => sql`(${day}::date)::timestamp::timestamptz`;
const after = (day: string) => sql`(${day}::date + 1)::timestamp::timestamptz`;
/** A time inside either span. */
const timeIn = (x: SQL, a: TrendSpan, b: TrendSpan) => sql`((${x} >= ${at(a.from)} and ${x} < ${after(a.to)}) or (${x} >= ${at(b.from)} and ${x} < ${after(b.to)}))`;
/** A day inside either span. */
const dayIn = (x: SQL, a: TrendSpan, b: TrendSpan) => sql`((${x} >= ${a.from}::date and ${x} <= ${a.to}::date) or (${x} >= ${b.from}::date and ${x} <= ${b.to}::date))`;
const list = (xs: readonly string[], type: "text" | "date") => sql`array[${sql.join(xs.map((x) => sql`${x}`), sql`, `)}]::${sql.raw(type)}[]`;

/** Month values into the two runs; a month with no row is 0. */
const pairOf = (by: Map<string, number>, now: TrendSpan, before: TrendSpan, round = (n: number) => n): TrendPair => ({
  now: now.months.map((m) => round(by.get(m) ?? 0)),
  before: before.months.map((m) => round(by.get(m) ?? 0)),
});
const add = (by: Map<string, number>, key: string, n: number) => by.set(key, (by.get(key) ?? 0) + n);

export function reportTrendRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // DASH-01 ?months=3|6|12
  r.get("/reports/trends", async (c) => {
    const range = TREND_RANGES.find((n) => String(n) === c.req.query("months")) ?? TREND_RANGES[0];
    const roles = c.var.roles;
    const me = c.var.userId ?? null;
    const body = await inTenant(c, async (tx): Promise<ReportTrends> => {
      const today = await localToday(tx);
      const { now, before, billNow, billBefore } = trendSpans(today, range);
      const buckets = [...before.months, ...now.months];
      const lasts = [...lastDays(before), ...lastDays(now)];
      const under = new Set([before.months.at(-1)!, now.months.at(-1)!]);

      // --- Hours and verification: visits that took place and done facility sessions, by person and month.
      const worked = await tx
        .select({
          month: sql<string>`to_char(${serviceAt}, 'YYYY-MM')`,
          staffId: visits.staffId,
          hours: sql<number>`coalesce(sum(${visitHours}), 0)::float`,
          visits: sql<number>`count(*)::int`,
          verified: sql<number>`count(*) filter (where ${visits.verification} = 'verified')::int`,
        })
        .from(visits)
        .where(and(inArray(visits.status, HAPPENED), timeIn(serviceAt, now, before)))
        .groupBy(sql`1`, visits.staffId);
      const taught = await tx
        .select({ month: sql<string>`to_char(${sessionAt}, 'YYYY-MM')`, staffId: facilitySessions.staffId, hours: sql<number>`coalesce(sum(${sessionHours}), 0)::float` })
        .from(facilitySessions)
        .where(and(eq(facilitySessions.status, "done"), timeIn(sessionAt, now, before)))
        .groupBy(sql`1`, facilitySessions.staffId);
      const hoursOf = new Map<string, number>(); // month|staff
      for (const w of [...worked, ...taught]) add(hoursOf, `${w.month}|${w.staffId}`, w.hours);

      // Each person's target for each month, cut to the share of the month's weekdays counted (PLAT-07, as the Hours report does).
      const { holidaysLowerTargets } = await agencyRules(tx);
      const days = await tx.execute<{ month: string; counted: number; weekdays: number }>(sql`
        select b.month, count(*) filter (where g.d <= b.last and (not ${holidaysLowerTargets} or not exists (select 1 from app.holidays h where h.day = g.d)))::int as counted,
          count(*)::int as weekdays
        from unnest(${list(buckets, "text")}, ${list(lasts, "date")}) as b(month, last)
        cross join lateral generate_series((b.month || '-01')::date, ((b.month || '-01')::date + interval '1 month' - interval '1 day')::date, interval '1 day') as g(d)
        where extract(isodow from g.d) < 6
        group by b.month`);
      const share = new Map(days.map((d) => [d.month, d.weekdays ? d.counted / d.weekdays : 0]));
      const targets = await tx.execute<{ month: string; staff_id: string; hours: number }>(sql`
        select b.month, t.staff_id, t.hours::float as hours
        from unnest(${list(buckets, "text")}) as b(month)
        cross join lateral (
          select distinct on (h.staff_id) h.staff_id, h.hours from app.hour_targets h
          where h.starts_on <= (b.month || '-01')::date order by h.staff_id, h.starts_on desc
        ) t
        where t.hours > 0`);
      const people = await tx.select({ id: staff.id, region: staff.region, active: staff.active, roles: staff.roles, supervisorId: staff.supervisorId }).from(staff);
      const personOf = new Map(people.map((p) => [p.id, p]));
      const bookable = (p: (typeof people)[number]) => p.active && p.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role));
      const regionOf = (id: string) => personOf.get(id)?.region ?? NO_REGION;
      const regionHours = new Map<string, Map<string, number>>();
      const regionTarget = new Map<string, Map<string, number>>();
      const into = (to: Map<string, Map<string, number>>, region: string, month: string, n: number) => {
        if (!to.has(region)) to.set(region, new Map());
        add(to.get(region)!, month, n);
      };
      for (const [key, h] of hoursOf) {
        const [month, id] = key.split("|") as [string, string];
        into(regionHours, regionOf(id), month, h);
      }
      for (const t of targets) {
        const p = personOf.get(t.staff_id);
        // As the Hours report: people who deliver visits, and anyone who delivered in the month.
        if (!p || !(bookable(p) || hoursOf.has(`${t.month}|${t.staff_id}`))) continue;
        into(regionTarget, regionOf(t.staff_id), t.month, t.hours * (share.get(t.month) ?? 0));
      }
      const regionVisits = new Map<string, Map<string, number>>();
      const regionVerified = new Map<string, Map<string, number>>();
      for (const w of worked) {
        into(regionVisits, regionOf(w.staffId), w.month, w.visits);
        into(regionVerified, regionOf(w.staffId), w.month, w.verified);
      }
      // Regions by name, "No region" last; past REGION_LINES the rest are one line.
      const ranked = [...new Set([...regionHours.keys(), ...regionTarget.keys(), ...regionVisits.keys()])].sort((a, b) =>
        a === NO_REGION ? 1 : b === NO_REGION ? -1 : a.localeCompare(b),
      );
      const own = ranked.length > REGION_LINES ? ranked.slice(0, REGION_LINES - 1) : ranked;
      const lineOf = (region: string) => (own.includes(region) ? region : "other");
      const fold = (from: Map<string, Map<string, number>>) => {
        const out = new Map<string, Map<string, number>>();
        for (const [region, by] of from) for (const [month, n] of by) into(out, lineOf(region), month, n);
        return out;
      };
      const lines = [...own, ...(ranked.length > own.length ? ["other"] : [])];
      const [fh, ft, fv, fd] = [fold(regionHours), fold(regionTarget), fold(regionVisits), fold(regionVerified)];
      const none = new Map<string, number>();

      // --- Referrals: received, answered, and the minutes to answer.
      const refs = await tx
        .select({
          month: sql<string>`to_char(${referrals.receivedAt}, 'YYYY-MM')`,
          received: sql<number>`count(*)::int`,
          answered: sql<number>`count(${referrals.respondedAt})::int`,
          minutes: sql<number>`coalesce(sum(extract(epoch from ${referrals.respondedAt} - ${referrals.receivedAt}) / 60), 0)::float`,
        })
        .from(referrals)
        .where(timeIn(sql`${referrals.receivedAt}`, now, before))
        .groupBy(sql`1`);
      const refBy = (k: "received" | "answered" | "minutes") => new Map(refs.map((x) => [x.month, x[k]]));

      // --- Authorizations ending: each week from today, of active individuals, as the Authorizations report finds them.
      const later = sql`exists (select 1 from ${authorizations} n where n.client_id = ${authorizations.clientId} and n.vendor_service_id = ${authorizations.vendorServiceId} and n.start_date > ${authorizations.startDate})`;
      const ends = await tx
        .select({
          week: sql<number>`((${authorizations.endDate} - current_date) / 7)::int`,
          soon: sql<boolean>`(${authorizations.endDate} <= current_date + ${SOON_DAYS}::int)`,
          asked: sql<boolean>`(${later} or ${authorizations.renewalRequestedAt} is not null)`,
          n: sql<number>`count(*)::int`,
        })
        .from(authorizations)
        .innerJoin(clients, eq(clients.id, authorizations.clientId))
        .where(
          and(
            eq(clients.status, "active"),
            sql`${authorizations.status} <> 'ended'`,
            sql`${authorizations.endDate} >= current_date`,
            sql`${authorizations.endDate} < current_date + ${TREND_AHEAD_WEEKS * 7}::int`,
          ),
        )
        .groupBy(sql`1`, sql`2`, sql`3`);
      const weeks = Array.from({ length: TREND_AHEAD_WEEKS }, (_, i) => {
        const d = new Date(`${today}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() + i * 7);
        return d.toISOString().slice(0, 10);
      });
      const asked = weeks.map((_, i) => ends.filter((e) => e.week === i && e.asked).reduce((s, e) => s + e.n, 0));
      const notAsked = weeks.map((_, i) => ends.filter((e) => e.week === i && !e.asked).reduce((s, e) => s + e.n, 0));
      const endingSoon = ends.filter((e) => e.soon).reduce((s, e) => s + e.n, 0);
      const notAskedSoon = ends.filter((e) => e.soon && !e.asked).reduce((s, e) => s + e.n, 0);

      // --- Crisis calls.
      const calls = await tx
        .select({ month: sql<string>`to_char(${crisisCalls.receivedAt}, 'YYYY-MM')`, n: sql<number>`count(*)::int` })
        .from(crisisCalls)
        .where(timeIn(sql`${crisisCalls.receivedAt}`, now, before))
        .groupBy(sql`1`);

      // --- Billing, by the month of service: paid, entered and not paid, and paid short (BILL-05).
      const bills = await tx.execute<{ month: string; paid: number; awaiting: number; short: number; short_n: number }>(sql`
        select to_char(i.month, 'YYYY-MM') as month,
          coalesce(sum(i.paid_cents) filter (where i.paid_cents is not null), 0)::float as paid,
          coalesce(sum(i.amount_cents) filter (where i.paid_cents is null), 0)::float as awaiting,
          coalesce(sum(greatest(0, i.amount_cents - i.paid_cents)) filter (where i.paid_cents is not null), 0)::float as short,
          count(*) filter (where i.paid_cents is not null and i.paid_cents < i.amount_cents)::int as short_n
        from app.invoices i
        where ${dayIn(sql`i.month`, billNow, billBefore)}
        group by 1`);
      const billBy = (k: "paid" | "awaiting" | "short") => new Map(bills.map((x) => [x.month, x[k]]));
      const [missing] = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from (
          select distinct s.regional_center_id, date_trunc('month', ${serviceAt})
          from ${visits}
          join ${authorizations} a on a.id = ${visits.authorizationId}
          join app.vendor_services s on s.id = a.vendor_service_id
          where ${visits.status} = 'approved' and ${visits.invoiceLineId} is null
            and ${serviceAt} >= ${at(`${back(today.slice(0, 7), 6)}-01`)} and ${serviceAt} < ${at(`${today.slice(0, 7)}-01`)}
            and not exists (select 1 from app.invoices i where i.regional_center_id = s.regional_center_id and i.month = date_trunc('month', ${serviceAt})::date)
        ) x`);

      // --- Training: open assignments on live courses at the end of each month, and those done by then (LMS-02).
      const courses = await tx.execute<{ month: string; assigned: number; done: number }>(sql`
        select b.month,
          count(*) filter (where e.assigned_at < (b.last + 1)::timestamp::timestamptz and (e.ended_at is null or e.ended_at >= (b.last + 1)::timestamp::timestamptz))::int as assigned,
          count(*) filter (where e.assigned_at < (b.last + 1)::timestamp::timestamptz and (e.ended_at is null or e.ended_at >= (b.last + 1)::timestamp::timestamptz)
            and e.completed_at < (b.last + 1)::timestamp::timestamptz)::int as done
        from unnest(${list(buckets, "text")}, ${list(lasts, "date")}) as b(month, last)
        cross join app.course_enrollments e
        join app.courses k on k.id = e.course_id and k.archived_at is null
        group by b.month`);
      const courseBy = (k: "assigned" | "done") => new Map(courses.map((x) => [x.month, x[k]]));
      const { people: holders } = await requiredCredentials(tx);
      const states = holders.flatMap((p) => p.required.map((x) => x.state));
      const expired = states.filter((s) => s === "expired").length;
      const expiring = states.filter((s) => s === "expiring").length;

      // --- Reports due (RPT-04), for those who may read them: the writers the reader sees, by the month due.
      let deadlines: ReportTrends["deadlines"] = null;
      let pastDue = 0;
      if (roleCan(roles, "report_deadlines", "read")) {
        const team = teamOf(roles, me);
        const due = await tx.execute<{ month: string; on_time: number; late: number }>(sql`
          select to_char(d.due_on, 'YYYY-MM') as month,
            count(*) filter (where d.met_at is not null and d.met_at::date <= d.due_on)::int as on_time,
            count(*) filter (where (d.met_at is not null and d.met_at::date > d.due_on) or (d.met_at is null and d.due_on < current_date))::int as late
          from app.reports_due d
          join app.report_deadlines s on s.id = d.deadline_id
          join app.staff w on w.id = s.writer_id
          where ${dayIn(sql`d.due_on`, now, before)} and ${team}
          group by 1`);
        deadlines = {
          onTime: pairOf(new Map(due.map((x) => [x.month, x.on_time])), now, before),
          late: pairOf(new Map(due.map((x) => [x.month, x.late])), now, before),
        };
        const [open] = await tx.execute<{ n: number }>(sql`
          select count(*)::int as n from app.reports_due d
          join app.report_deadlines s on s.id = d.deadline_id
          join app.staff w on w.id = s.writer_id
          where d.met_at is null and d.due_on < current_date and s.ended_at is null and ${team}`);
        pastDue = open!.n;
      }

      // --- Incidents (QA-04), for those who review them; what the reader sees of them is row-level security.
      let incidents: ReportTrends["incidents"] = null;
      if (roleCan(roles, "incidents", "approve")) {
        const kinds = await agencyKinds(tx);
        const since = `${back(today.slice(0, 7), KIND_MONTHS - 1)}-01`;
        const most = await tx.execute<{ kind_id: string; n: number }>(sql`
          select kind_id, count(*)::int as n from app.incidents where occurred_at >= ${at(since)} group by 1 order by 2 desc, 1 limit 3`);
        const chosen = kinds.filter((k) => most.some((m) => m.kind_id === k.id));
        const counted = await tx.execute<{ month: string; kind_id: string; n: number }>(sql`
          select to_char(occurred_at, 'YYYY-MM') as month, kind_id, count(*)::int as n from app.incidents
          where ${timeIn(sql`occurred_at`, now, before)} group by 1, 2`);
        const byKind = (match: (id: string) => boolean) => {
          const by = new Map<string, number>();
          for (const x of counted) if (match(x.kind_id)) add(by, x.month, x.n);
          return pairOf(by, now, before);
        };
        const other = byKind((id) => !chosen.some((k) => k.id === id));
        incidents = [
          ...chosen.map((k) => ({ kind: kindOut(k), count: byKind((id) => id === k.id) })),
          ...([...other.now, ...other.before].some((n) => n > 0) ? [{ kind: null, count: other }] : []),
        ];
      }

      // --- Supervision (SUP-03), for those who may read it: everyone for the office, else the reader's own team.
      let supervision: ReportTrends["supervision"] = null;
      let shortLast = 0;
      if (roleCan(roles, "supervision", "read")) {
        const office = roles.includes("owner") || roles.includes("operations");
        const mine = (id: string) => office || (me !== null && personOf.get(id)?.supervisorId === me);
        const target = await settingsOf(tx);
        const done = await tx.execute<{ month: string; staff_id: string; minutes: number; meetings: number }>(sql`
          select to_char(v.day, 'YYYY-MM') as month, p.staff_id, sum(v.minutes)::int as minutes, count(*)::int as meetings
          from app.supervision_people p join app.supervisions v on v.id = p.supervision_id
          where ${dayIn(sql`v.day`, now, before)}
          group by 1, 2`);
        const doneOf = new Map(done.map((d) => [`${d.month}|${d.staff_id}`, d]));
        const peopleBy = new Map<string, number>();
        const metBy = new Map<string, number>();
        const lastMonth = previousMonth(today.slice(0, 7));
        for (const [key, h] of hoursOf) {
          const [month, id] = key.split("|") as [string, string];
          if (!mine(id) || round1(h) <= 0) continue;
          const d = doneOf.get(key);
          const s = supervisionState(round1(h), d?.minutes ?? 0, d?.meetings ?? 0, target);
          // A month under way has its meetings still to come: the minutes alone say if it is on track.
          const met = under.has(month) ? (d?.minutes ?? 0) >= s.targetMinutes : s.state === "met";
          add(peopleBy, month, 1);
          if (met) add(metBy, month, 1);
          if (month === lastMonth && s.state === "short") shortLast++;
        }
        supervision = { people: pairOf(peopleBy, now, before), met: pairOf(metBy, now, before) };
      }

      // --- Needs a look: what someone has to act on, most urgent first.
      const lastBill = billNow.months.at(-1)!;
      const look: ReportLook[] = [];
      if (notAskedSoon) look.push({ kind: "authorizations", count: notAskedSoon, days: SOON_DAYS });
      if (expired) look.push({ kind: "credentials", count: expired });
      if (pastDue) look.push({ kind: "deadlines", count: pastDue });
      if (missing!.n) look.push({ kind: "billing_missing", count: missing!.n });
      const shortN = bills.find((b) => b.month === lastBill)?.short_n ?? 0;
      if (shortN) look.push({ kind: "billing_short", count: shortN, month: lastBill });
      if (shortLast) look.push({ kind: "supervision", count: shortLast, month: previousMonth(today.slice(0, 7)) });

      await tx.insert(auditEvents).values(audit(c, "view", "report", null, null, { report: "trends", months: range }));
      return {
        today,
        range,
        now,
        before,
        look,
        hours: lines.map((region) => ({ region, hours: pairOf(fh.get(region) ?? none, now, before, round1), target: pairOf(ft.get(region) ?? none, now, before, round1) })),
        verification: lines.map((region) => ({ region, visits: pairOf(fv.get(region) ?? none, now, before), verified: pairOf(fd.get(region) ?? none, now, before) })),
        referrals: { received: pairOf(refBy("received"), now, before), answered: pairOf(refBy("answered"), now, before), answerMinutes: pairOf(refBy("minutes"), now, before, Math.round) },
        authorizations: { weeks, asked, notAsked, days: SOON_DAYS, endingSoon, notAskedSoon },
        crisis: { calls: pairOf(new Map(calls.map((x) => [x.month, x.n])), now, before) },
        billing: {
          now: billNow,
          before: billBefore,
          paidCents: pairOf(billBy("paid"), billNow, billBefore),
          awaitingCents: pairOf(billBy("awaiting"), billNow, billBefore),
          shortCents: pairOf(billBy("short"), billNow, billBefore),
        },
        training: { assigned: pairOf(courseBy("assigned"), now, before), done: pairOf(courseBy("done"), now, before), expired, expiring },
        deadlines,
        incidents,
        supervision,
      };
    });
    return c.json(body);
  });

  return r;
}
