// Reports (DASH-01 to DASH-04). Each report answers one question for the
// owner or operations, and every number on it has a list behind it: a region
// opens its people, a person opens their visits, a month opens its referrals.
// Lists carry client names only where the staff app already shows them; the
// referral and crisis lists carry initials for the export, so an export holds no
// full names, and a name for the screen (CLIENT-01: in full for an Owner or
// Operations, or for the client's own BCBA or team member; initials otherwise).
// Every read is audited with the report's name and the filter, never a name.
// The training report names family contacts on screen; its export does not.
import { Hono, type Context } from "hono";
import { and, asc, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import {
  auditEvents,
  authorizations,
  clientContacts,
  clients,
  courseEnrollments,
  courseLessons,
  courses,
  crisisCalls,
  facilities,
  facilitySessions,
  holidays,
  hourTargets,
  invoices,
  lessonCompletions,
  referrals,
  regionalCenters,
  staff,
  vendorServices,
  visits,
  withTenant,
  type Db,
  type Tx,
} from "@tendline/db";
import { nextMonth, previousMonth } from "@tendline/domain";
import {
  BOOKABLE_ROLES,
  CRISIS_OUTCOMES,
  NO_REGION,
  VISIT_OPEN_STATUSES,
  REPORT_BILLING_MONTHS,
  REPORT_ENDING_DAYS,
  REPORT_MONTHS,
  VISIT_DELIVERED_STATUSES,
  VISIT_DONE_STATUSES,
  VISIT_FLAG_CODES,
  type AuthorizationsReport,
  type BillingCenterRow,
  type BillingReport,
  type CredentialsReport,
  type CredentialTypeRow,
  type CrisisReport,
  type IncidentsReport,
  type HoursReport,
  type HoursRow,
  type NotesOverdueReport,
  type ReferralMonthRow,
  type ReferralReason,
  type ReferralsReport,
  type ReportMonth,
  type ReportSession,
  type ReportVisit,
  type TrainingCourseRow,
  type TrainingPersonRow,
  type TrainingReport,
  type VerificationReport,
  type VerificationRow,
  type VisitFlagCode,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { requiredCredentials } from "./staff.ts";
import { agencyKinds, kindOut } from "./incidents.ts";
import { dayOf, local, split, viewerToday } from "./time.ts";
import { unitsPeriodOf, unitsUsedIn } from "./units.ts";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const round1 = (n: number) => Math.round(n * 10) / 10;
/** Visits that took place: sent for review, approved, sent back to fix, or billed. */
export const HAPPENED = [...new Set([...VISIT_DELIVERED_STATUSES, ...VISIT_DONE_STATUSES])];
/** The day a visit counts on: when it started, or when it was booked to. */
export const serviceAt = sql`coalesce(${visits.checkInAt}, ${visits.scheduledStart})`;
/** Hours from check-in to check-out; the booked length when a time is missing. */
export const visitHours = sql<number>`extract(epoch from coalesce(${visits.checkOutAt} - ${visits.checkInAt}, ${visits.scheduledEnd} - ${visits.scheduledStart})) / 3600`;
/** VISIT-10: a done facility session counts on the day it started, by its checked hours. */
export const sessionAt = sql`coalesce(${facilitySessions.checkInAt}, ${facilitySessions.scheduledStart})`;
export const sessionHours = sql<number>`extract(epoch from coalesce(${facilitySessions.checkOutAt} - ${facilitySessions.checkInAt}, ${facilitySessions.scheduledEnd} - ${facilitySessions.scheduledStart})) / 3600`;
const sessionsInMonth = (month: string, extra?: SQL) =>
  and(eq(facilitySessions.status, "done"), sql`${sessionAt} >= ${monthAt(month)}`, sql`${sessionAt} < ${monthAt(nextMonth(month))}`, extra);

/** Local midnight on the first of a month, in the agency's time zone. */
const monthAt = (month: string) => sql`(${`${month}-01`}::date)::timestamp::timestamptz`;
/** "A.S.": how a screen names a client to someone who must not see the name. */
export const initialsOf = (first: string, last: string) => `${first.charAt(0)}.${last.charAt(0)}.`;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** The agency's today (D-26): report months, hour targets and authorization end dates are on the agency's calendar. */
export async function localToday(tx: Tx): Promise<string> {
  const [t] = await tx.execute<{ today: string }>(sql`select current_date::text as today`);
  return t!.today;
}

/** The month asked for, if it is one of the months a report offers; else this month. */
export async function reportMonth(tx: Tx, raw: string | undefined): Promise<ReportMonth> {
  const today = await localToday(tx);
  const current = today.slice(0, 7);
  let oldest = current;
  for (let i = 1; i < REPORT_MONTHS; i++) oldest = previousMonth(oldest);
  const month = raw && MONTH.test(raw) && raw <= current && raw >= oldest ? raw : current;
  const [w] = await tx.execute<{ passed: number; total: number; holidays: number; holidays_passed: number }>(sql`
    select count(*) filter (where not off and d <= current_date)::int as passed, count(*) filter (where not off)::int as total,
      count(*) filter (where off)::int as holidays, count(*) filter (where off and d <= current_date)::int as holidays_passed
    from (
      select g.d::date as d, exists (select 1 from ${holidays} h where h.day = g.d::date) as off
      from generate_series(${`${month}-01`}::date, (${`${month}-01`}::date + interval '1 month' - interval '1 day')::date, interval '1 day') as g(d)
      where extract(isodow from g.d) < 6
    ) x`);
  return {
    month,
    today,
    monthOver: month < current,
    workingDays: { passed: w!.passed, total: w!.total, holidays: w!.holidays, holidaysPassed: w!.holidays_passed },
  };
}

/** Visits that took place in a month, with the filter given. */
const inMonth = (month: string, extra?: SQL) =>
  and(inArray(visits.status, HAPPENED), sql`${serviceAt} >= ${monthAt(month)}`, sql`${serviceAt} < ${monthAt(nextMonth(month))}`, extra);

/** Each person's monthly target for a month: the newest one that started by then. */
async function targetsFor(tx: Tx, month: string): Promise<Map<string, number>> {
  const rows = await tx
    .selectDistinctOn([hourTargets.staffId], { staffId: hourTargets.staffId, hours: hourTargets.hours })
    .from(hourTargets)
    .where(sql`${hourTargets.startsOn} <= ${`${month}-01`}::date`)
    .orderBy(hourTargets.staffId, sql`${hourTargets.startsOn} desc`);
  return new Map(rows.filter((r) => r.hours > 0).map((r) => [r.staffId, r.hours]));
}

/** PLAT-07: each person's month target, lowered by the holidays' share of working days when the rule is on. */
async function scaledTargets(tx: Tx, m: ReportMonth, holidaysLowerTargets: boolean): Promise<Map<string, number>> {
  const w = m.workingDays;
  const scale = holidaysLowerTargets && w.total + w.holidays ? w.total / (w.total + w.holidays) : 1;
  return new Map([...(await targetsFor(tx, m.month))].map(([id, hours]) => [id, hours * scale]));
}

/** SUP-03: each person's delivered hours in a month, visits and facility sessions, as the Hours report counts them; one person's when named. */
export async function deliveredHours(tx: Tx, month: string, staffId?: string): Promise<Map<string, number>> {
  const delivered = await tx
    .select({ staffId: visits.staffId, hours: sql<number>`coalesce(sum(${visitHours}), 0)::float` })
    .from(visits)
    .where(inMonth(month, staffId ? eq(visits.staffId, staffId) : undefined))
    .groupBy(visits.staffId);
  const taught = await tx
    .select({ staffId: facilitySessions.staffId, hours: sql<number>`coalesce(sum(${sessionHours}), 0)::float` })
    .from(facilitySessions)
    .where(sessionsInMonth(month, staffId ? eq(facilitySessions.staffId, staffId) : undefined))
    .groupBy(facilitySessions.staffId);
  const out = new Map<string, number>();
  for (const d of [...delivered, ...taught]) out.set(d.staffId, (out.get(d.staffId) ?? 0) + d.hours);
  return out;
}

/**
 * DASH-04 on the Staff list: each person's hours this month (visits and facility
 * sessions, as the Hours report counts them) and their month target.
 */
export async function hoursThisMonth(tx: Tx): Promise<{ month: string; byPerson: Map<string, { hours: number; target: number | null }> }> {
  const m = await reportMonth(tx, undefined);
  const { holidaysLowerTargets } = await agencyRules(tx);
  const targets = await scaledTargets(tx, m, holidaysLowerTargets);
  const delivered = await tx.select({ staffId: visits.staffId, hours: sql<number>`coalesce(sum(${visitHours}), 0)::float` }).from(visits).where(inMonth(m.month)).groupBy(visits.staffId);
  const taught = await tx
    .select({ staffId: facilitySessions.staffId, hours: sql<number>`coalesce(sum(${sessionHours}), 0)::float` })
    .from(facilitySessions)
    .where(sessionsInMonth(m.month))
    .groupBy(facilitySessions.staffId);
  const byPerson = new Map<string, { hours: number; target: number | null }>();
  for (const id of new Set([...delivered.map((d) => d.staffId), ...taught.map((d) => d.staffId), ...targets.keys()])) {
    const hours = (delivered.find((d) => d.staffId === id)?.hours ?? 0) + (taught.find((d) => d.staffId === id)?.hours ?? 0);
    const target = targets.get(id);
    byPerson.set(id, { hours: round1(hours), target: target === undefined ? null : round1(target) });
  }
  return { month: m.month, byPerson };
}

export function reportRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  // A CSV download, or a report read for the monthly PDF (DASH-05), is recorded as an export,
  // so the audit log can tell it from a look (PLAT-03).
  const seen = (c: Context<Env>, tx: Tx, report: string, detail: Record<string, unknown>) => {
    const format = c.req.query("export");
    const exported = format === "csv" || format === "pdf";
    return tx.insert(auditEvents).values(audit(c, exported ? "export" : "view", "report", null, null, { report, ...detail, ...(exported ? { format } : {}) }));
  };

  // DASH-01, DASH-03, DASH-04 ?month=YYYY-MM  ?region=<name>|none  ?staff=<id>  ?team=me
  r.get("/reports/hours", async (c) => {
    const regionParam = c.req.query("region")?.slice(0, 80) || null;
    const staffParam = c.req.query("staff");
    const teamParam = c.req.query("team") === "me";
    const body = await inTenant(c, async (tx): Promise<HoursReport> => {
      const m = await reportMonth(tx, c.req.query("month"));
      const { holidaysLowerTargets } = await agencyRules(tx);
      // PLAT-07: with the rule on, a holiday is not a working day and the month's target drops by its share.
      // Off, holidays count as working days and the target stays whole.
      const w = m.workingDays;
      const days = holidaysLowerTargets ? { passed: w.passed, total: w.total } : { passed: w.passed + w.holidaysPassed, total: w.total + w.holidays };
      const share = days.total ? days.passed / days.total : 1;
      const targets = await scaledTargets(tx, m, holidaysLowerTargets);
      const delivered = await tx
        .select({ staffId: visits.staffId, n: sql<number>`count(*)::int`, hours: sql<number>`coalesce(sum(${visitHours}), 0)::float`, verified: sql<number>`count(*) filter (where ${visits.verification} = 'verified')::int` })
        .from(visits)
        .where(inMonth(m.month))
        .groupBy(visits.staffId);
      const worked = new Map(delivered.map((d) => [d.staffId, d]));
      const taught = new Map(
        (
          await tx
            .select({ staffId: facilitySessions.staffId, n: sql<number>`count(*)::int`, hours: sql<number>`coalesce(sum(${sessionHours}), 0)::float` })
            .from(facilitySessions)
            .where(sessionsInMonth(m.month))
            .groupBy(facilitySessions.staffId)
        ).map((d) => [d.staffId, d]),
      );
      // People who deliver visits: active consultants and BCBAs, and anyone who delivered one this month.
      const people = (await tx.select().from(staff).orderBy(asc(staff.name))).filter(
        (p) => worked.has(p.id) || taught.has(p.id) || (p.active && p.roles.some((role) => (BOOKABLE_ROLES as readonly string[]).includes(role))),
      );
      const regionKey = (region: string | null) => region ?? NO_REGION;
      const personRow = (p: (typeof people)[number]): HoursRow => {
        const d = worked.get(p.id);
        const s = taught.get(p.id);
        const target = targets.get(p.id) ?? null;
        return {
          key: p.id,
          label: p.name,
          hours: round1((d?.hours ?? 0) + (s?.hours ?? 0)),
          targetToDate: target === null ? null : round1(target * share),
          monthTarget: target === null ? null : round1(target),
          people: 1,
          visits: d?.n ?? 0,
          sessions: s?.n ?? 0,
          verified: d?.verified ?? 0,
        };
      };
      const add = (key: string, label: string, rows: HoursRow[]): HoursRow => {
        const withTarget = rows.filter((x) => x.monthTarget !== null);
        return {
          key,
          label,
          hours: round1(rows.reduce((s, x) => s + x.hours, 0)),
          targetToDate: withTarget.length ? round1(withTarget.reduce((s, x) => s + x.targetToDate!, 0)) : null,
          monthTarget: withTarget.length ? round1(withTarget.reduce((s, x) => s + x.monthTarget!, 0)) : null,
          people: rows.reduce((s, x) => s + x.people, 0),
          visits: rows.reduce((s, x) => s + x.visits, 0),
          sessions: rows.reduce((s, x) => s + x.sessions, 0),
          verified: rows.reduce((s, x) => s + x.verified, 0),
        };
      };
      const all = people.map((p) => ({ p, row: personRow(p) }));

      const person = staffParam && UUID.test(staffParam) ? people.find((p) => p.id === staffParam) : undefined;
      if (person) {
        const row = personRow(person);
        const list = await tx
          .select({
            id: visits.id,
            start: local(serviceAt),
            end: local(sql`coalesce(${visits.checkOutAt}, ${visits.scheduledEnd})`),
            hours: sql<number>`${visitHours}::float`,
            clientId: clients.id,
            firstName: clients.firstName,
            lastName: clients.lastName,
            service: vendorServices.name,
            status: visits.status,
            verification: visits.verification,
            flags: visits.flags,
          })
          .from(visits)
          .innerJoin(clients, eq(clients.id, visits.clientId))
          .innerJoin(authorizations, eq(authorizations.id, visits.authorizationId))
          .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
          .where(inMonth(m.month, eq(visits.staffId, person.id)))
          .orderBy(serviceAt);
        const items: ReportVisit[] = list.map((v) => ({
          id: v.id,
          day: v.start!.slice(0, 10),
          start: v.start!.slice(11),
          end: v.end!.slice(11),
          hours: round1(v.hours),
          client: { id: v.clientId, firstName: v.firstName, lastName: v.lastName },
          service: v.service,
          status: v.status,
          verification: v.verification,
          flags: v.flags.map((f) => f.code),
        }));
        const held = await tx
          .select({
            id: facilitySessions.id,
            start: local(sessionAt),
            end: local(sql`coalesce(${facilitySessions.checkOutAt}, ${facilitySessions.scheduledEnd})`),
            hours: sql<number>`${sessionHours}::float`,
            facilityId: facilities.id,
            facilityName: facilities.name,
            service: facilitySessions.service,
            topic: facilitySessions.topic,
            verification: facilitySessions.verification,
            flags: facilitySessions.flags,
          })
          .from(facilitySessions)
          .innerJoin(facilities, eq(facilities.id, facilitySessions.facilityId))
          .where(sessionsInMonth(m.month, eq(facilitySessions.staffId, person.id)))
          .orderBy(sessionAt);
        const sessions: ReportSession[] = held.map((x) => ({
          id: x.id,
          day: x.start!.slice(0, 10),
          start: x.start!.slice(11),
          end: x.end!.slice(11),
          hours: round1(x.hours),
          facility: { id: x.facilityId, name: x.facilityName },
          service: x.service,
          topic: x.topic,
          verification: x.verification,
          flags: x.flags.map((f) => f.code),
        }));
        await seen(c, tx, "hours", { month: m.month, staff: person.id, count: items.length, sessions: sessions.length });
        return {
          ...m,
          holidaysLowerTargets,
          team: false,
          region: regionKey(person.region),
          person: { id: person.id, name: person.name, region: person.region, monthTarget: row.monthTarget, targetToDate: row.targetToDate },
          rows: [],
          totals: row,
          visits: items,
          sessions,
        };
      }

      // DASH-03: a supervisor's own people, one row each.
      if (teamParam) {
        const mine = all.filter(({ p }) => p.supervisorId !== null && p.supervisorId === c.var.userId).map(({ row }) => row);
        await seen(c, tx, "hours", { month: m.month, region: "team", count: mine.length });
        return { ...m, holidaysLowerTargets, team: true, region: null, person: null, rows: mine, totals: add("total", "Team total", mine), visits: [], sessions: [] };
      }

      const region = regionParam && all.some(({ p }) => regionKey(p.region) === regionParam) ? regionParam : null;
      let rows: HoursRow[];
      if (region) {
        rows = all.filter(({ p }) => regionKey(p.region) === region).map(({ row }) => row);
      } else {
        const groups = new Map<string, HoursRow[]>();
        for (const { p, row } of all) groups.set(regionKey(p.region), [...(groups.get(regionKey(p.region)) ?? []), row]);
        rows = [...groups.entries()]
          .map(([key, list]) => add(key, key === NO_REGION ? "No region" : key, list))
          .sort((a, b) => (a.key === NO_REGION ? 1 : b.key === NO_REGION ? -1 : a.label.localeCompare(b.label)));
      }
      await seen(c, tx, "hours", { month: m.month, region: region ? "one" : "all", count: rows.length });
      return { ...m, holidaysLowerTargets, team: false, region, person: null, rows, totals: add("total", region ? "Region total" : "All regions", rows), visits: [], sessions: [] };
    });
    return c.json(body);
  });

  // DASH-03 ?team=me: checked-out visits not submitted the agency's submitOverdueHours later, oldest first (D-128).
  // Without team, every one the reader may see. CLIENT-01: the client by full name for an Owner, Operations,
  // or the client's own BCBA or team member; as initials for anyone else.
  r.get("/reports/notes-overdue", async (c) => {
    const team = c.req.query("team") === "me";
    const office = c.var.roles.includes("owner") || c.var.roles.includes("operations");
    const reader = c.var.userId ?? null;
    const body = await inTenant(c, async (tx): Promise<NotesOverdueReport> => {
      const { submitOverdueHours } = await agencyRules(tx);
      const rows = await tx
        .select({
          visitId: visits.id,
          staffId: staff.id,
          staffName: staff.name,
          clientId: clients.id,
          firstName: clients.firstName,
          lastName: clients.lastName,
          assigned: reader
            ? sql<boolean>`(${clients.bcbaId} = ${reader} or exists (select 1 from app.client_team ct where ct.client_id = ${clients.id} and ct.staff_id = ${reader} and ct.ended_on is null))`
            : sql<boolean>`false`,
          checkedOut: local(visits.checkOutAt),
          status: visits.status,
        })
        .from(visits)
        .innerJoin(staff, eq(staff.id, visits.staffId))
        .innerJoin(clients, eq(clients.id, visits.clientId))
        .where(
          and(
            inArray(visits.status, [...VISIT_OPEN_STATUSES]),
            sql`${visits.checkOutAt} < now() - make_interval(hours => ${submitOverdueHours})`,
            team ? (c.var.userId ? eq(staff.supervisorId, c.var.userId) : sql`false`) : undefined,
          ),
        )
        .orderBy(asc(visits.checkOutAt))
        .limit(200);
      await seen(c, tx, "notes_overdue", { region: team ? "team" : "all", count: rows.length });
      return {
        hours: submitOverdueHours,
        items: rows.map((x) => ({
          visitId: x.visitId,
          staff: { id: x.staffId, name: x.staffName },
          client: { id: x.clientId, name: office || x.assigned ? `${x.lastName}, ${x.firstName}` : initialsOf(x.firstName, x.lastName) },
          checkedOut: split(x.checkedOut)!,
          sentBack: x.status === "sent_back",
        })),
      };
    });
    return c.json(body);
  });

  // VISIT-03 ?month=YYYY-MM
  r.get("/reports/verification", async (c) => {
    const body = await inTenant(c, async (tx): Promise<VerificationReport> => {
      const m = await reportMonth(tx, c.req.query("month"));
      const per = await tx
        .select({
          id: staff.id,
          name: staff.name,
          region: staff.region,
          visits: sql<number>`count(*)::int`,
          verified: sql<number>`count(*) filter (where ${visits.verification} = 'verified')::int`,
          flagged: sql<number>`count(*) filter (where ${visits.verification} = 'flagged')::int`,
          manual: sql<number>`count(*) filter (where ${visits.checkInMethod} = 'manual')::int`,
        })
        .from(visits)
        .innerJoin(staff, eq(staff.id, visits.staffId))
        .where(inMonth(m.month))
        .groupBy(staff.id, staff.name, staff.region)
        .orderBy(asc(staff.name));
      const flagRows = await tx
        .select({ flags: visits.flags })
        .from(visits)
        .where(inMonth(m.month, sql`jsonb_array_length(${visits.flags}) > 0`));
      const counts = new Map<VisitFlagCode, number>();
      for (const f of flagRows.flatMap((x) => x.flags)) counts.set(f.code, (counts.get(f.code) ?? 0) + 1);
      const rows: VerificationRow[] = per.map((p) => ({
        staff: { id: p.id, name: p.name, region: p.region },
        visits: p.visits,
        verified: p.verified,
        flagged: p.flagged,
        manual: p.manual,
      }));
      const sum = (k: "visits" | "verified" | "flagged" | "manual") => rows.reduce((s, x) => s + x[k], 0);
      await seen(c, tx, "verification", { month: m.month, count: rows.length });
      return {
        ...m,
        rows,
        totals: { visits: sum("visits"), verified: sum("verified"), flagged: sum("flagged"), manual: sum("manual") },
        flags: VISIT_FLAG_CODES.filter((code) => counts.has(code))
          .map((code) => ({ code, count: counts.get(code)! }))
          .sort((a, b) => b.count - a.count),
      };
    });
    return c.json(body);
  });

  // REF-05 ?month=YYYY-MM lists that month's referrals.
  r.get("/reports/referrals", async (c) => {
    const monthParam = c.req.query("month");
    // A referral is no one's client yet: only an Owner or Operations reads the name.
    const office = c.var.roles.includes("owner") || c.var.roles.includes("operations");
    const body = await inTenant(c, async (tx): Promise<ReferralsReport> => {
      const today = await localToday(tx);
      const months = [today.slice(0, 7)];
      while (months.length < REPORT_MONTHS) months.push(previousMonth(months.at(-1)!));
      const oldest = months.at(-1)!;
      const by = await tx
        .select({
          month: sql<string>`to_char(${referrals.receivedAt}, 'YYYY-MM')`,
          received: sql<number>`count(*)::int`,
          onTime: sql<number>`count(*) filter (where ${referrals.respondedAt} <= ${referrals.respondBy})::int`,
          late: sql<number>`count(*) filter (where ${referrals.respondedAt} > ${referrals.respondBy} or (${referrals.respondedAt} is null and ${referrals.respondBy} < now()))::int`,
          waiting: sql<number>`count(*) filter (where ${referrals.respondedAt} is null and ${referrals.respondBy} >= now())::int`,
          average: sql<number | null>`round(avg(extract(epoch from ${referrals.respondedAt} - ${referrals.receivedAt}) / 60))::int`,
          accepted: sql<number>`count(*) filter (where ${referrals.status} = 'accepted')::int`,
          declined: sql<number>`count(*) filter (where ${referrals.status} = 'declined')::int`,
          waitlisted: sql<number>`count(*) filter (where ${referrals.status} = 'waitlisted')::int`,
        })
        .from(referrals)
        .where(sql`${referrals.receivedAt} >= ${monthAt(oldest)}`)
        .groupBy(sql`1`);
      const rows: ReferralMonthRow[] = months.map((month) => {
        const x = by.find((b) => b.month === month);
        return {
          month,
          received: x?.received ?? 0,
          onTime: x?.onTime ?? 0,
          late: x?.late ?? 0,
          waiting: x?.waiting ?? 0,
          averageMinutes: x?.average ?? null,
          accepted: x?.accepted ?? 0,
          declined: x?.declined ?? 0,
          waitlisted: x?.waitlisted ?? 0,
        };
      });
      const month = monthParam && months.includes(monthParam) ? monthParam : null;
      const list = month
        ? await tx
            .select({
              id: referrals.id,
              firstName: referrals.firstName,
              lastName: referrals.lastName,
              center: sql<string>`coalesce(${regionalCenters.shortName}, ${regionalCenters.name})`,
              received: local(referrals.receivedAt),
              responded: local(referrals.respondedAt),
              minutes: sql<number | null>`round(extract(epoch from ${referrals.respondedAt} - ${referrals.receivedAt}) / 60)::int`,
              onTime: sql<boolean | null>`case when ${referrals.respondedAt} is not null then ${referrals.respondedAt} <= ${referrals.respondBy} when ${referrals.respondBy} < now() then false end`,
              status: referrals.status,
            })
            .from(referrals)
            .innerJoin(regionalCenters, eq(regionalCenters.id, referrals.regionalCenterId))
            .where(and(sql`${referrals.receivedAt} >= ${monthAt(month)}`, sql`${referrals.receivedAt} < ${monthAt(nextMonth(month))}`))
            .orderBy(referrals.receivedAt)
        : [];
      // D-117: each referral's latest reason, while it still waits or once it is declined.
      const reasons = await tx.execute<{ status: "waitlisted" | "declined"; reason: ReferralReason; count: number }>(sql`
        select r.status, w.reason, count(*)::int as count
        from app.referrals r
        cross join lateral (select e.reason from app.referral_events e
          where e.referral_id = r.id and e.kind = 'status' and e.status = r.status order by e.at desc limit 1) w
        where r.status in ('waitlisted', 'declined') and w.reason is not null and r.received_at >= ${monthAt(month ?? oldest)}
          ${month ? sql`and r.received_at < ${monthAt(nextMonth(month))}` : sql``}
        group by 1, 2 order by 3 desc, 2`);
      await seen(c, tx, "referrals", { month, count: list.length });
      return {
        today,
        reasons: [...reasons],
        months: rows,
        month,
        referrals: list.map((x) => ({
          id: x.id,
          initials: initialsOf(x.firstName, x.lastName),
          name: office ? `${x.lastName}, ${x.firstName}` : initialsOf(x.firstName, x.lastName),
          center: x.center,
          receivedAt: split(x.received)!,
          respondedAt: split(x.responded),
          minutes: x.minutes,
          onTime: x.onTime,
          status: x.status,
        })),
      };
    });
    return c.json(body);
  });

  // AUTH-04 ?days=30|60|90
  r.get("/reports/authorizations", async (c) => {
    const days = REPORT_ENDING_DAYS.find((d) => String(d) === c.req.query("days")) ?? REPORT_ENDING_DAYS[0];
    const body = await inTenant(c, async (tx): Promise<AuthorizationsReport> => {
      const today = await localToday(tx);
      const later = sql`exists (select 1 from ${authorizations} n where n.client_id = ${authorizations.clientId} and n.vendor_service_id = ${authorizations.vendorServiceId} and n.start_date > ${authorizations.startDate})`;
      const rows = await tx
        .select({
          a: authorizations,
          used: unitsUsedIn(authorizations.id),
          unitsPeriod: unitsPeriodOf(authorizations.vendorServiceId),
          client: { id: clients.id, firstName: clients.firstName, lastName: clients.lastName },
          service: vendorServices.name,
          unit: vendorServices.unit,
          center: { id: regionalCenters.id, name: regionalCenters.name, shortName: regionalCenters.shortName },
          bcbaId: staff.id,
          bcbaName: staff.name,
          renewed: sql<boolean>`${later}`,
          requested: dayOf(authorizations.renewalRequestedAt),
        })
        .from(authorizations)
        .innerJoin(clients, eq(clients.id, authorizations.clientId))
        .innerJoin(vendorServices, eq(vendorServices.id, authorizations.vendorServiceId))
        // D-179: the individual's center, so a community partner's authorization is listed too.
        .innerJoin(regionalCenters, eq(regionalCenters.id, clients.regionalCenterId))
        .leftJoin(staff, eq(staff.id, clients.bcbaId))
        .where(
          and(
            eq(clients.status, "active"),
            sql`${authorizations.status} <> 'ended'`,
            gte(authorizations.endDate, today),
            sql`${authorizations.endDate} <= current_date + ${days}::int`,
          ),
        )
        .orderBy(asc(authorizations.endDate), asc(clients.lastName));
      await seen(c, tx, "authorizations", { days, count: rows.length });
      return {
        today,
        days,
        items: rows.map((x) => ({
          id: x.a.id,
          number: x.a.number,
          endDate: x.a.endDate,
          daysLeft: daysBetween(today, x.a.endDate),
          unitsAuthorized: x.a.unitsAuthorized,
          unitsApproved: x.a.unitsApproved,
          unitsUsed: Number(x.used),
          unitsPeriod: x.unitsPeriod,
          unit: x.unit,
          service: x.service,
          client: x.client,
          center: x.center,
          bcba: x.bcbaId && x.bcbaName ? { id: x.bcbaId, name: x.bcbaName } : null,
          renewed: x.renewed,
          renewalRequestedOn: x.requested,
        })),
      };
    });
    return c.json(body);
  });

  // BILL-05, BILL-06 ?months=6|12  ?center=<id>
  r.get("/reports/billing", async (c) => {
    const months = REPORT_BILLING_MONTHS.find((n) => String(n) === c.req.query("months")) ?? REPORT_BILLING_MONTHS[0];
    const centerParam = c.req.query("center");
    const body = await inTenant(c, async (tx): Promise<BillingReport> => {
      const today = await localToday(tx);
      const current = today.slice(0, 7);
      let from = current;
      for (let i = 0; i < months; i++) from = previousMonth(from);
      const centers = await tx.select().from(regionalCenters).orderBy(asc(regionalCenters.name));
      const entered = await tx
        .select()
        .from(invoices)
        .where(and(gte(invoices.month, `${from}-01`), lt(invoices.month, `${current}-01`)))
        .orderBy(sql`${invoices.month} desc`);
      // Ended months with approved visits still off an invoice.
      const missing = await tx.execute<{ center: string; month: string }>(sql`
        select distinct s.regional_center_id as center, to_char(${serviceAt}, 'YYYY-MM') as month
        from ${visits}
        join ${authorizations} a on a.id = ${visits.authorizationId}
        join ${vendorServices} s on s.id = a.vendor_service_id
        where ${visits.status} = 'approved' and ${visits.invoiceLineId} is null
          and ${serviceAt} >= ${monthAt(from)} and ${serviceAt} < ${monthAt(current)}
          and not exists (select 1 from ${invoices} i where i.regional_center_id = s.regional_center_id and i.month = date_trunc('month', ${serviceAt})::date)
        order by 2`);
      const rowFor = (list: typeof entered, notEntered: string[]): Omit<BillingCenterRow, "center"> => {
        const paid = list.filter((i) => i.paidCents !== null);
        return {
          entered: list.length,
          notEntered,
          billedCents: list.reduce((s, i) => s + i.amountCents, 0),
          paidCents: paid.reduce((s, i) => s + i.paidCents!, 0),
          awaitingCents: list.filter((i) => i.paidCents === null).reduce((s, i) => s + i.amountCents, 0),
          shortCents: paid.reduce((s, i) => s + Math.max(0, i.amountCents - i.paidCents!), 0),
          averageDaysToPay: paid.length ? Math.round(paid.reduce((s, i) => s + daysBetween(i.enteredOn, i.paidOn!), 0) / paid.length) : null,
        };
      };
      // Every active center, and any inactive one with something in the months covered.
      const rows: BillingCenterRow[] = centers
        .map((center) => ({
          center: { id: center.id, name: center.name, shortName: center.shortName },
          ...rowFor(entered.filter((i) => i.regionalCenterId === center.id), missing.filter((x) => x.center === center.id).map((x) => x.month)),
        }))
        .filter((x, i) => centers[i]!.active || x.entered || x.notEntered.length);
      const chosen = centerParam && UUID.test(centerParam) ? centers.find((x) => x.id === centerParam) : undefined;
      const list = chosen ? entered.filter((i) => i.regionalCenterId === chosen.id) : [];
      await seen(c, tx, "billing", { months, center: chosen?.id ?? null, count: rows.length });
      return {
        today,
        months,
        from,
        rows,
        totals: rowFor(entered, rows.flatMap((x) => x.notEntered)),
        center: chosen ? { id: chosen.id, name: chosen.name } : null,
        invoices: list.map((i) => ({
          month: i.month.slice(0, 7),
          amountCents: i.amountCents,
          enteredOn: i.enteredOn,
          paidCents: i.paidCents,
          paidOn: i.paidOn,
          note: i.paymentNote,
        })),
      };
    });
    return c.json(body);
  });

  // CRISIS-04 ?month=YYYY-MM  ?outcome=all|<outcome> lists the calls.
  r.get("/reports/crisis", async (c) => {
    const outcomeParam = c.req.query("outcome");
    const outcome = outcomeParam === "all" ? "all" : (CRISIS_OUTCOMES.find((o) => o === outcomeParam) ?? null);
    const office = c.var.roles.includes("owner") || c.var.roles.includes("operations");
    const reader = c.var.userId ?? null;
    const body = await inTenant(c, async (tx): Promise<CrisisReport> => {
      const m = await reportMonth(tx, c.req.query("month"));
      const range = and(sql`${crisisCalls.receivedAt} >= ${monthAt(m.month)}`, sql`${crisisCalls.receivedAt} < ${monthAt(nextMonth(m.month))}`);
      const by = await tx
        .select({ outcome: crisisCalls.outcome, n: sql<number>`count(*)::int` })
        .from(crisisCalls)
        .where(range)
        .groupBy(crisisCalls.outcome);
      const [t] = await tx
        .select({
          calls: sql<number>`count(*)::int`,
          average: sql<number | null>`round(avg(${crisisCalls.minutes}))::int`,
          open: sql<number>`count(*) filter (where ${crisisCalls.followUp} <> 'none' and ${crisisCalls.followUpDoneAt} is null)::int`,
          done: sql<number>`count(*) filter (where ${crisisCalls.followUp} <> 'none' and ${crisisCalls.followUpDoneAt} is not null)::int`,
        })
        .from(crisisCalls)
        .where(range);
      const list = outcome
        ? await tx
            .select({
              id: crisisCalls.id,
              received: local(crisisCalls.receivedAt),
              clientId: clients.id,
              firstName: clients.firstName,
              lastName: clients.lastName,
              assigned: reader
                ? sql<boolean>`(${clients.bcbaId} = ${reader} or exists (select 1 from app.client_team ct where ct.client_id = ${clients.id} and ct.staff_id = ${reader} and ct.ended_on is null))`
                : sql<boolean>`false`,
              takenBy: staff.name,
              minutes: crisisCalls.minutes,
              outcome: crisisCalls.outcome,
              followUp: crisisCalls.followUp,
              doneAt: crisisCalls.followUpDoneAt,
            })
            .from(crisisCalls)
            .innerJoin(clients, eq(clients.id, crisisCalls.clientId))
            .innerJoin(staff, eq(staff.id, crisisCalls.takenBy))
            .where(and(range, outcome === "all" ? undefined : eq(crisisCalls.outcome, outcome)))
            .orderBy(sql`${crisisCalls.receivedAt} desc`)
        : [];
      await seen(c, tx, "crisis", { month: m.month, outcome, count: list.length });
      return {
        ...m,
        calls: t!.calls,
        averageMinutes: t!.average,
        outcomes: CRISIS_OUTCOMES.map((o) => ({ outcome: o, count: by.find((b) => b.outcome === o)?.n ?? 0 })),
        followUps: { open: t!.open, done: t!.done },
        outcome,
        list: list.map((x) => ({
          id: x.id,
          receivedAt: split(x.received)!,
          initials: initialsOf(x.firstName, x.lastName),
          name: office || x.assigned ? `${x.lastName}, ${x.firstName}` : initialsOf(x.firstName, x.lastName),
          clientId: x.clientId,
          takenBy: x.takenBy,
          minutes: x.minutes,
          outcome: x.outcome,
          followUp: x.followUp,
          followUpDone: x.doneAt !== null,
        })),
      };
    });
    return c.json(body);
  });

  // QA-04: incidents by kind for the last REPORT_MONTHS months, and the open corrective actions. What the
  // reader sees of them is row-level security (migration 0145): Owner and Operations see every one.
  r.get("/reports/incidents", async (c) => {
    const office = c.var.roles.includes("owner") || c.var.roles.includes("operations");
    const reader = c.var.userId ?? null;
    const body = await inTenant(c, async (tx): Promise<IncidentsReport> => {
      const today = await localToday(tx);
      const months = [today.slice(0, 7)];
      while (months.length < REPORT_MONTHS) months.unshift(previousMonth(months[0]!));
      const kinds = await agencyKinds(tx);
      const counted = await tx.execute<{ kind_id: string; month: string; n: number }>(sql`
        select kind_id, to_char(occurred_at, 'YYYY-MM') as month, count(*)::int as n
        from app.incidents where occurred_at >= ${monthAt(months[0]!)} group by 1, 2`);
      const rows = kinds
        .map((k) => {
          const counts = months.map((m) => counted.find((x) => x.kind_id === k.id && x.month === m)?.n ?? 0);
          return { kind: kindOut(k), counts, total: counts.reduce((a, b) => a + b, 0) };
        })
        .filter((x) => x.kind.active || x.total);
      const totals = months.map((_, i) => rows.reduce((s, x) => s + x.counts[i]!, 0));
      const open = await tx.execute<{
        id: string; incident_id: string; occurred_on: string; kind_id: string; first_name: string | null; last_name: string | null;
        assigned: boolean; title: string; assignee: string; due_on: string; overdue: boolean;
      }>(sql`
        select t.id, t.incident_id, to_char(i.occurred_at, 'YYYY-MM-DD') as occurred_on, i.kind_id, c.first_name, c.last_name,
          coalesce(c.bcba_id = ${reader}::uuid or exists (select 1 from app.client_team ct where ct.client_id = c.id and ct.staff_id = ${reader}::uuid and ct.ended_on is null), false) as assigned,
          t.title, s.name as assignee, t.due_on::text as due_on, (t.due_on < current_date) as overdue
        from app.tasks t
        join app.incidents i on i.id = t.incident_id
        join app.staff s on s.id = t.assignee_id
        left join app.clients c on c.id = i.client_id
        where t.done_at is null
        order by t.due_on, t.created_at`);
      const kindById = new Map(kinds.map((k) => [k.id, kindOut(k)]));
      await seen(c, tx, "incidents", { count: open.length });
      return {
        today,
        months,
        rows,
        totals,
        actions: open.map((a) => {
          const initials = a.first_name !== null ? initialsOf(a.first_name, a.last_name ?? "") : null;
          return {
            id: a.id,
            incidentId: a.incident_id,
            occurredOn: a.occurred_on,
            kind: kindById.get(a.kind_id)!,
            initials,
            client: initials === null ? null : office || a.assigned ? `${a.last_name}, ${a.first_name}` : initials,
            what: a.title,
            assignee: a.assignee,
            dueOn: a.due_on,
            overdue: a.overdue,
          };
        }),
      };
    });
    return c.json(body);
  });

  // STAFF-02 ?type=<credential type id> lists who needs it.
  r.get("/reports/credentials", async (c) => {
    const typeParam = c.req.query("type");
    const body = await inTenant(c, async (tx): Promise<CredentialsReport> => {
      const { today, types, people } = await requiredCredentials(tx);
      const rows: CredentialTypeRow[] = types
        .filter((t) => t.active)
        .map((t) => {
          const states = people.flatMap((p) => p.required.filter((x) => x.type.id === t.id).map((x) => x.state));
          const n = (s: string) => states.filter((x) => x === s).length;
          return {
            type: { id: t.id, name: t.name, expires: t.expires },
            required: states.length,
            current: n("current"),
            expiring: n("expiring"),
            expired: n("expired"),
            missing: n("missing"),
          };
        })
        .filter((x) => x.required);
      const type = typeParam && UUID.test(typeParam) ? types.find((t) => t.id === typeParam) : undefined;
      const RANK = { expired: 0, missing: 1, expiring: 2, current: 3 } as const;
      const list = type
        ? people
            .flatMap(({ person, required }) =>
              required
                .filter((x) => x.type.id === type.id)
                .map((x) => ({ id: person.id, name: person.name, title: person.title, state: x.state, expiresOn: x.credential?.expiresOn ?? null })),
            )
            .sort((a, b) => RANK[a.state] - RANK[b.state] || (a.expiresOn ?? "").localeCompare(b.expiresOn ?? "") || a.name.localeCompare(b.name))
        : [];
      await seen(c, tx, "credentials", { type: type?.id ?? null, count: list.length });
      return { today, rows, type: type ? { id: type.id, name: type.name } : null, people: list };
    });
    return c.json(body);
  });

  // LMS-02 ?course=<id> lists who has it. Open assignments on live courses; a BCBA's
  // view is cut to their own clients by the same row rules as the course page.
  r.get("/reports/training", async (c) => {
    const courseParam = c.req.query("course");
    const body = await inTenant(c, async (tx): Promise<TrainingReport> => {
      const today = (await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`))[0]!.d;
      const counts = await tx
        .select({ courseId: courseLessons.courseId, n: sql<number>`count(*)::int` })
        .from(courseLessons)
        .where(sql`${courseLessons.archivedAt} is null`)
        .groupBy(courseLessons.courseId);
      const lessonCount = new Map(counts.map((x) => [x.courseId, x.n]));
      const live = (
        await tx.select({ id: courses.id, title: courses.title }).from(courses).where(sql`${courses.archivedAt} is null and ${courses.publishedAt} is not null`).orderBy(sql`${courses.title}->>'en'`)
      ).map((k) => ({ ...k, lessons: lessonCount.get(k.id) ?? 0 }));
      const rows = await tx
        .select({
          id: courseEnrollments.id,
          courseId: courseEnrollments.courseId,
          staffId: courseEnrollments.staffId,
          staffName: staff.name,
          staffTitle: staff.title,
          contactName: clientContacts.name,
          relationship: clientContacts.relationship,
          clientId: clients.id,
          firstName: clients.firstName,
          lastName: clients.lastName,
          assignedOn: sql<string>`${dayOf(courseEnrollments.assignedAt)}`,
          completedOn: dayOf(courseEnrollments.completedAt),
          done: sql<number>`(select count(*) from ${lessonCompletions} lc join ${courseLessons} l on l.id = lc.lesson_id and l.archived_at is null where lc.enrollment_id = "course_enrollments"."id")::int`,
          lastDoneOn: sql<string | null>`(select ${dayOf(sql`max(lc.completed_at)`)} from ${lessonCompletions} lc where lc.enrollment_id = "course_enrollments"."id")`,
        })
        .from(courseEnrollments)
        .innerJoin(courses, eq(courses.id, courseEnrollments.courseId))
        .leftJoin(staff, eq(staff.id, courseEnrollments.staffId))
        .leftJoin(clientContacts, eq(clientContacts.id, courseEnrollments.contactId))
        .leftJoin(clients, eq(clients.id, courseEnrollments.clientId))
        .where(and(sql`${courseEnrollments.endedAt} is null`, sql`${courses.archivedAt} is null`));
      const byCourse: TrainingCourseRow[] = live
        .map((k) => {
          const mine = rows.filter((e) => e.courseId === k.id);
          const finished = mine.filter((e) => e.completedOn).length;
          const started = mine.filter((e) => !e.completedOn && e.done > 0).length;
          return {
            course: { id: k.id, title: k.title.en },
            lessons: k.lessons,
            assigned: mine.length,
            staff: mine.filter((e) => e.staffId).length,
            finished,
            started,
            notStarted: mine.length - finished - started,
          };
        })
        .filter((x) => x.assigned);
      const picked = courseParam && UUID.test(courseParam) ? live.find((k) => k.id === courseParam) : undefined;
      // Not started first, then furthest behind, then the latest to finish.
      const rank = (p: TrainingPersonRow) => (p.completedOn ? 2 : p.done ? 1 : 0);
      const people: TrainingPersonRow[] = picked
        ? rows
            .filter((e) => e.courseId === picked.id)
            .map((e) => ({
              enrollmentId: e.id,
              person: e.staffId
                ? { kind: "staff" as const, id: e.staffId, name: e.staffName ?? "", title: e.staffTitle || null }
                : { kind: "contact" as const, name: e.contactName ?? "", relationship: e.relationship!, clientId: e.clientId!, client: initialsOf(e.firstName ?? "", e.lastName ?? "") },
              done: e.done,
              assignedOn: e.assignedOn,
              lastDoneOn: e.lastDoneOn,
              completedOn: e.completedOn,
            }))
            .sort((a, b) => rank(a) - rank(b) || a.done - b.done || a.assignedOn.localeCompare(b.assignedOn) || a.person.name.localeCompare(b.person.name))
        : [];
      await seen(c, tx, "training", { course: picked?.id ?? null, count: people.length });
      return { today, rows: byCourse, course: picked ? { id: picked.id, title: picked.title.en, lessons: picked.lessons } : null, people };
    });
    return c.json(body);
  });

  r.get("/reports/:name", (c) => fail(c, 404, "NOT_FOUND", "No report with that name"));

  return r;
}
