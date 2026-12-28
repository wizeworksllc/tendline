// The consultant app's own lists (NAV-15, D-91): the schedule, service logs,
// and mileage and expenses of the signed-in person, whatever role they hold.
// Everyone reads only their own here. Reads that name clients are audited.
import { Hono, type Context } from "hono";
import { and, eq, inArray, isNotNull, isNull, ne, not, or, sql, type SQL } from "drizzle-orm";
import { auditEvents, facilitySessions, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { listSort, MY_VISIT_VIEWS, myVisitStart, type MyVisitRow, type MyVisits, type MyVisitView, type VisitStatus, MY_LOG_SORT_START, MY_LOG_SORTS, SERVICE_LOG_VIEWS, SCHEDULE_MAX_DAYS, type ExpenseCategory, type ListSort, type MyLogSort, type MyServiceLogRow, type MyServiceLogs, type ServiceLogAttention, type ServiceLogGroup, type ServiceLogPeople, type VisitSummary, type MySchedule, type MyStatus, type MyTravel, type ServiceLogView, type TravelRow } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { sessionsWhere } from "./facility-sessions.ts";
import { type Env, fail, zoneOf } from "./http.ts";
import { agencyRules } from "./holidays.ts";
import { noteStateOf } from "./individual-notes.ts";
import { parseListSearch, parseSearchWords } from "./parse.ts";
import { narrowed, narrowOf, noticesOf, peopleMatching, personAsked, type NarrowedTo } from "./service-log-parts.ts";
import { addDays, dayStart, local, mondayOf, split, viewerToday } from "./time.ts";
import { HAS_SERVICE_LOG, historyOf, inOrder, LOG_ORDER, pageOf, rowsQuery, serviceLogPage, summaryOut, type PageAsked, type Row } from "./visits.ts";

const isDay = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** A visit by where its service log stands: checked out and not submitted, sent back, waiting for the office, or done (D-128). */
const LOG = {
  unsubmitted: and(eq(visits.status, "in_progress"), isNotNull(visits.checkOutAt))!,
  sent_back: eq(visits.status, "sent_back"),
  review: eq(visits.status, "submitted"),
  approved: inArray(visits.status, ["approved", "billed", "locked"]),
};
/** The visits a view lists. */
const VIEW: Record<ServiceLogView, SQL> = { todo: or(LOG.unsubmitted, LOG.sent_back)!, review: LOG.review, approved: LOG.approved, all: HAS_SERVICE_LOG };
/** A visit not submitted is late the agency's hours after check-out (D-42). */
const lateAfter = (hours: number) => sql`${visits.checkOutAt} < now() - make_interval(hours => ${hours}::int)`;

/** The visits that never had a service log to write, or do not have one yet. */
const NO_LOG: readonly VisitStatus[] = ["scheduled", "cancelled", "missed"];

/** Each visit with where its service log stands and what the row says about it. */
async function workRows(tx: Tx, found: Row[], late: SQL, hours: number): Promise<MyVisitRow[]> {
  const said = new Map(found.map((x) => [x.v.id, x.v.servicesPerformed]));
  const rows = found.map(summaryOut);
  const ids = rows.map((v) => v.id);
  // What each row says: its group, when it falls due, when it was submitted and approved.
  const facts = ids.length
    ? await tx
        .select({
          id: visits.id,
          late: sql<boolean>`coalesce(${late}, false)`,
          due: local(sql`${visits.checkOutAt} + make_interval(hours => ${hours}::int)`),
          submitted: local(sql`${visits.submittedAt}`),
          approved: local(sql`(select a.decided_at from app.approvals a where a.visit_id = ${visits.id} and a.decision in ('approved', 'auto_approved') order by a.decided_at desc limit 1)`),
        })
        .from(visits)
        .where(inArray(visits.id, ids))
    : [];
  const fact = new Map(facts.map((x) => [x.id, x]));
  const notes = await noteStateOf(tx, ids);
  const groupOf = (v: VisitSummary): ServiceLogGroup | null =>
    NO_LOG.includes(v.status) || (v.status === "in_progress" && !v.checkOut) ? null : v.status === "sent_back" ? "sent_back" : v.status === "submitted" ? "review" : v.status !== "in_progress" ? "approved" : fact.get(v.id)!.late ? "late" : "to_submit";
  const items: MyVisitRow[] = [];
  for (const v of rows) {
    const group = groupOf(v);
    const owed = group === "sent_back" || group === "late" || group === "to_submit";
    const f = fact.get(v.id)!;
    items.push({
      visit: v,
      group,
      note: notes.get(v.id) ?? null,
      servicesPerformed: said.get(v.id) ?? null,
      dueAt: owed && group !== "sent_back" ? split(f.due) : null,
      sentBack: group === "sent_back" ? ((await historyOf(tx, v.id)).findLast((e) => e.decision === "sent_back") ?? null) : null,
      submittedAt: owed ? null : split(f.submitted),
      approvedAt: group === "approved" ? split(f.approved) : null,
    });
  }
  return items;
}

/**
 * EXP-01 to EXP-03, EXP-05: one person's month of driving and expenses, as
 * check-out recorded them. A trip whose miles were changed carries the
 * worked-out miles and the reason; toCheck while the visit's review has not
 * yet passed a MILEAGE_EDITED flag (D-103).
 */
export async function travelOf(tx: Tx, staffId: string, month: string, today: string): Promise<MyTravel> {
  const from = `${month}-01`;
  const next = addDays(from, 32).slice(0, 7);
  const within = (col: SQL) => sql`${col} >= ${dayStart(from)} and ${col} < ${dayStart(`${next}-01`)}`;
  // The rate payroll pays: the one on the trip, or else the one in effect that day.
  const rate = (at: SQL) => sql`coalesce(t.rate_mills, (select mr.rate_mills from app.mileage_rates mr where mr.effective_from <= ${at}::date order by mr.effective_from desc limit 1))`;
  const rows = await tx.execute<{ id: string; kind: TravelRow["kind"]; name: string; service_name: string | null; session_service: TravelRow["sessionService"]; day: string; miles: string | null; mills: number | null; worked_out: string | null; reason: string | null; to_check: boolean; expenses: { id: string; category: ExpenseCategory; amountCents: number; note: string | null; receipt: boolean }[] }>(sql`
    select * from (
      select v.id, 'visit' as kind, k.first_name || ' ' || k.last_name as name, vs.name as service_name, null::text as session_service, v.scheduled_start as at,
        to_char(v.scheduled_start at time zone app.viewer_zone(), 'YYYY-MM-DD') as day, t.claimed_miles as miles, ${rate(sql`v.scheduled_start`)} as mills,
        t.calculated_miles as worked_out, t.edit_reason as reason,
        (v.flags @> '[{"code":"MILEAGE_EDITED"}]'::jsonb and v.status in ('in_progress', 'submitted')) as to_check,
        coalesce((select json_agg(json_build_object('id', e.id, 'category', e.category, 'amountCents', e.amount_cents, 'note', e.note, 'receipt', e.receipt_key is not null) order by e.created_at)
          from app.visit_expenses e where e.visit_id = v.id), '[]') as expenses
      from app.visits v join app.clients k on k.id = v.client_id left join app.trips t on t.visit_id = v.id
        join app.authorizations a on a.id = v.authorization_id join app.vendor_services vs on vs.id = a.vendor_service_id
      where v.staff_id = ${staffId} and v.status <> 'cancelled' and ${within(sql`v.scheduled_start`)}
      union all
      select s.id, 'session', f.name, null, s.service, s.scheduled_start, to_char(s.scheduled_start at time zone app.viewer_zone(), 'YYYY-MM-DD'), t.claimed_miles, ${rate(sql`s.scheduled_start`)},
        t.calculated_miles, t.edit_reason, false, '[]'::json
      from app.facility_sessions s join app.facilities f on f.id = s.facility_id join app.trips t on t.session_id = s.id
      where s.staff_id = ${staffId} and s.status <> 'cancelled' and ${within(sql`s.scheduled_start`)}
    ) x where coalesce(x.miles, 0) > 0 or json_array_length(x.expenses) > 0
    order by x.at desc`);
  const items = rows.map((x): TravelRow => {
    const miles = Number(x.miles ?? 0);
    const workedOut = x.worked_out === null ? null : Number(x.worked_out);
    const changed = x.reason !== null || (workedOut !== null && workedOut !== miles);
    return {
      id: x.id, kind: x.kind, name: x.name, serviceName: x.service_name, sessionService: x.session_service, day: x.day, miles,
      mileageCents: miles && x.mills === null ? null : Math.round((miles * (x.mills ?? 0)) / 10),
      expenses: x.expenses,
      edit: changed && x.miles !== null ? { workedOutMiles: workedOut, reason: x.reason, toCheck: x.to_check } : null,
    };
  });
  const [todayRate] = await tx.execute<{ mills: number | null }>(sql`select mr.rate_mills as mills from app.mileage_rates mr where mr.effective_from <= ${today}::date order by mr.effective_from desc limit 1`);
  return {
    month,
    today,
    items,
    totals: {
      miles: Math.round(items.reduce((n, x) => n + x.miles, 0) * 10) / 10,
      mileageCents: items.reduce((n, x) => n + (x.mileageCents ?? 0), 0),
      expensesCents: items.reduce((n, x) => n + x.expenses.reduce((m, e) => m + e.amountCents, 0), 0),
    },
    rateMills: todayRate?.mills ?? null,
  };
}

export function myWorkRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);
  const todayOf = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`))[0]!.d;

  r.get("/me/status", async (c) => {
    const me = c.var.userId;
    if (!me) return c.json({ underWay: null, serviceLogs: 0 } satisfies MyStatus);
    const body = await inTenant(c, async (tx): Promise<MyStatus> => {
      const so = (since: typeof visits.checkInAt | typeof facilitySessions.checkInAt) => sql<number>`greatest(0, floor(extract(epoch from now() - ${since}) / 60))::int`;
      const [visit] = await tx
        .select({ minutes: so(visits.checkInAt) })
        .from(visits)
        .where(and(eq(visits.staffId, me), eq(visits.status, "in_progress"), isNotNull(visits.checkInAt), isNull(visits.checkOutAt)))
        .limit(1);
      const [session] = visit
        ? []
        : await tx.select({ minutes: so(facilitySessions.checkInAt) }).from(facilitySessions).where(and(eq(facilitySessions.staffId, me), eq(facilitySessions.status, "in_progress"))).limit(1);
      const [owed] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(visits)
        .where(and(eq(visits.staffId, me), VIEW.todo));
      return { underWay: visit ? { kind: "visit", minutes: visit.minutes } : session ? { kind: "session", minutes: session.minutes } : null, serviceLogs: owed!.n };
    });
    return c.json(body);
  });

  // ?from&to on the reader's clock; this week when missing. Longer than six weeks is cut, never refused.
  r.get("/me/schedule", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your schedule");
    const body = await inTenant(c, async (tx): Promise<MySchedule> => {
      const today = await todayOf(tx);
      const fromQ = c.req.query("from");
      const toQ = c.req.query("to");
      const from = isDay(fromQ) ? fromQ : mondayOf(today);
      const last = addDays(from, SCHEDULE_MAX_DAYS - 1);
      const to = isDay(toQ) && toQ >= from ? (toQ > last ? last : toQ) : addDays(from, 6);
      const found = await rowsQuery(
        tx,
        and(eq(visits.staffId, me), ne(visits.status, "cancelled"), sql`${visits.scheduledStart} >= ${dayStart(from)}`, sql`${visits.scheduledStart} < ${dayStart(to, 1)}`),
      );
      const sessions = await sessionsWhere(
        tx,
        and(
          eq(facilitySessions.staffId, me),
          ne(facilitySessions.status, "cancelled"),
          sql`${facilitySessions.scheduledStart} >= ${dayStart(from)}`,
          sql`${facilitySessions.scheduledStart} < ${dayStart(to, 1)}`,
        ),
      );
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "my_schedule", count: found.length }));
      return { from, to, today, visits: found.map(summaryOut), sessions };
    });
    return c.json(body);
  });

  // VISIT-19 (D-99, D-128): To do is every visit owed, sent back first, then
  // late, then to submit; In review and Approved are the submitted ones.
  // All is every one, however old (D-139): the owed ones on top (D-148), then in
  // review, then approved, the newest first in each. ?sort, ?size and ?page work in every view (D-155).
  // ?month, ?service and ?client narrow every view (D-154).
  r.get("/me/service-logs", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your service logs");
    const view = SERVICE_LOG_VIEWS.find((v) => v === c.req.query("view")) ?? "all";
    return c.json(await myLogs(c, me, view, narrowOf((k) => c.req.query(k)), listSort(c.req.query("sort"), MY_LOG_SORTS, MY_LOG_SORT_START[view]), pageOf(c.req.query("page"), c.req.query("size"))));
  });

  // D-161: the same list by words typed. They go in the body, never a URL.
  r.post("/me/service-logs/list", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your service logs");
    const { q, get } = parseListSearch(await c.req.json().catch(() => null));
    const view = SERVICE_LOG_VIEWS.find((v) => v === get("view")) ?? "all";
    return c.json(await myLogs(c, me, view, { ...narrowOf(get), q }, listSort(get("sort"), MY_LOG_SORTS, MY_LOG_SORT_START[view]), pageOf(get("page"), get("size"))));
  });

  // D-154: what the notice pill lists: the person's visits not submitted and the ones sent back, whatever month they are in.
  r.get("/me/service-logs/attention", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your service logs");
    return c.json(
      await inTenant(c, async (tx): Promise<ServiceLogAttention> => {
        // D-161: a record's page asks for its own only.
        const mine = and(eq(visits.staffId, me), narrowed(tx, narrowOf((k) => c.req.query(k))));
        const groups = await noticesOf(tx, { todo: LOG.unsubmitted, sent_back: LOG.sent_back }, mine);
        await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "my_service_logs_attention", count: groups.reduce((n, g) => n + g.items.length, 0) }));
        const review = await tx.$count(visits, and(mine, LOG.review));
        return { review, groups };
      }),
    );
  });

  // The individuals of the person's own service logs, by words typed: a name or UCI. They go in the body, never a URL.
  r.post("/me/service-logs/search", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your service logs");
    const { q } = parseSearchWords(await c.req.json().catch(() => null));
    return c.json(
      await inTenant(c, async (tx): Promise<ServiceLogPeople> => {
        const people = await peopleMatching(tx, q, eq(visits.staffId, me));
        await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "my_service_logs_search", count: people.length }));
        return { people };
      }),
    );
  });

  // D-169: Visits in the consultant app: the person's own visits, booked to approved, each with where its service log stands.
  r.get("/me/visits", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your visits");
    const view = MY_VISIT_VIEWS.find((v) => v === c.req.query("view")) ?? "all";
    const by = narrowOf((k) => c.req.query(k));
    const sort = listSort(c.req.query("sort"), MY_LOG_SORTS, myVisitStart(view));
    return c.json(
      await inTenant(c, async (tx): Promise<MyVisits> => {
        const { submitOverdueHours: hours } = await agencyRules(tx);
        const late = and(LOG.unsubmitted, lateAfter(hours))!;
        // A booked visit whose time passed with no check-in owes its log too (VISIT-30).
        const noCheckIn = and(eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} <= now()`)!;
        const of: Record<MyVisitView, SQL> = {
          all: sql`true`,
          booked: and(eq(visits.status, "scheduled"), sql`${visits.scheduledEnd} > now()`)!,
          now: and(eq(visits.status, "in_progress"), isNull(visits.checkOutAt))!,
          todo: or(LOG.unsubmitted, LOG.sent_back, noCheckIn)!,
          review: LOG.review,
          approved: LOG.approved,
          missed: eq(visits.status, "missed"),
          cancelled: eq(visits.status, "cancelled"),
        };
        const own = eq(visits.staffId, me);
        const fits = and(own, narrowed(tx, by));
        const all = (g: SQL) => sql<number>`(count(*) filter (where ${g}))::int`;
        const [counts] = await tx
          .select(Object.fromEntries(MY_VISIT_VIEWS.map((v) => [v, all(of[v])])) as Record<MyVisitView, SQL<number>>)
          .from(visits)
          .where(fits);
        const [owed] = await tx
          .select({ sent_back: all(LOG.sent_back), late: all(late), to_submit: all(and(LOG.unsubmitted, not(lateAfter(hours)))!) })
          .from(visits)
          .where(own);
        // What is still to do is on top: the logs to write or fix, then what is under way or booked, then the rest.
        const byState = sql`case when ${of.todo} then 0 when ${of.now} then 1 when ${of.booked} then 2 when ${LOG.review} then 3 when ${LOG.approved} then 4 else 5 end`;
        const shown = await serviceLogPage(tx, and(fits, of[view]), pageOf(c.req.query("page"), c.req.query("size")), inOrder(sort.key === "status" ? [byState] : LOG_ORDER[sort.key], sort.down));
        const items = await workRows(tx, shown.rows, late, hours);
        await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: `my_visits:${view}`, count: items.length }));
        return { view, counts: counts!, owed: owed!, items, page: shown.page, total: shown.total, client: await personAsked(tx, by.client, own), today: await todayOf(tx) };
      }),
    );
  });

  function myLogs(c: Context<Env>, me: string, view: ServiceLogView, by: NarrowedTo, sort: ListSort<MyLogSort>, page: PageAsked): Promise<MyServiceLogs> {
    return inTenant(c, async (tx): Promise<MyServiceLogs> => {
      const { submitOverdueHours: hours } = await agencyRules(tx);
      const late = and(LOG.unsubmitted, lateAfter(hours))!;
      const GROUP: Record<ServiceLogGroup, SQL> = { sent_back: LOG.sent_back, late, to_submit: and(LOG.unsubmitted, not(lateAfter(hours)))!, review: LOG.review, approved: LOG.approved };
      const fits = narrowed(tx, by);
      const n = (g: SQL) => sql<number>`(count(*) filter (where ${and(g, fits)}))::int`;
      const all = (g: SQL) => sql<number>`(count(*) filter (where ${g}))::int`;
      const [counted] = await tx
        .select({
          counts: { all: n(HAS_SERVICE_LOG), sent_back: n(GROUP.sent_back), late: n(GROUP.late), to_submit: n(GROUP.to_submit), review: n(GROUP.review), approved: n(GROUP.approved) },
          owed: { sent_back: all(GROUP.sent_back), late: all(GROUP.late), to_submit: all(GROUP.to_submit) },
        })
        .from(visits)
        .where(eq(visits.staffId, me));
      const mine = and(eq(visits.staffId, me), VIEW[view], fits);
      // The order of SERVICE_LOG_GROUPS.
      const byGroup = sql`case when ${GROUP.sent_back} then 0 when ${late} then 1 when ${LOG.unsubmitted} then 2 when ${LOG.review} then 3 else 4 end`;
      const shown = await serviceLogPage(tx, mine, page, inOrder(sort.key === "status" ? [byGroup] : LOG_ORDER[sort.key], sort.down), view === "todo");
      // Every one of these has a log, so each has its group.
      const items = (await workRows(tx, shown.rows, late, hours)) as MyServiceLogRow[];
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: `my_service_logs:${view}`, count: items.length }));
      return { view, ...counted!, items, page: shown.page, total: shown.total, client: await personAsked(tx, by.client, eq(visits.staffId, me)), today: await todayOf(tx) };
    });
  }

  // EXP-01, EXP-03: what the month's driving and expenses come to, as check-out recorded them.
  r.get("/me/travel", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your mileage");
    const body = await inTenant(c, async (tx): Promise<MyTravel> => {
      const today = await todayOf(tx);
      const asked = c.req.query("month") ?? "";
      const month = MONTH.test(asked) ? asked : today.slice(0, 7);
      const out = await travelOf(tx, me, month, today);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "my_travel", count: out.items.length }));
      return out;
    });
    return c.json(body);
  });

  return r;
}
