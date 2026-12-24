// The consultant app's own lists (NAV-15, D-91): the schedule, service logs,
// and mileage and expenses of the signed-in person, whatever role they hold.
// Everyone reads only their own here. Reads that name clients are audited.
import { Hono, type Context } from "hono";
import { and, eq, inArray, isNotNull, isNull, ne, not, or, sql, type SQL } from "drizzle-orm";
import { auditEvents, clients as clientsTable, facilitySessions, staff, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { SERVICE_LOG_GROUPS, SERVICE_LOG_VIEWS, SERVICE_LOGS_APPROVED_DAYS, SCHEDULE_MAX_DAYS, type ExpenseCategory, type MyServiceLogRow, type MyServiceLogs, type ServiceLogGroup, type VisitSummary, type MySchedule, type MyStatus, type MyTravel, type ServiceLogView, type TravelRow } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { sessionsWhere } from "./facility-sessions.ts";
import { type Env, fail, zoneOf } from "./http.ts";
import { agencyRules } from "./holidays.ts";
import { noteStateOf } from "./individual-notes.ts";
import { addDays, dayStart, local, mondayOf, split, viewerToday } from "./time.ts";
import { HAS_SERVICE_LOG, historyOf, pageAsked, rowsQuery, serviceLogPage, summaryOut } from "./visits.ts";

const isDay = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** A visit by where its service log stands: checked out and not submitted, sent back, waiting for the office, or done (D-128). */
const LOG = {
  unsubmitted: and(eq(visits.status, "in_progress"), isNotNull(visits.checkOutAt))!,
  sent_back: eq(visits.status, "sent_back"),
  review: eq(visits.status, "submitted"),
  approved: and(inArray(visits.status, ["approved", "billed", "locked"]), sql`${visits.scheduledStart} > now() - make_interval(days => ${SERVICE_LOGS_APPROVED_DAYS}::int)`)!,
};
/** The visits a view lists. */
const VIEW: Record<ServiceLogView, SQL> = { todo: or(LOG.unsubmitted, LOG.sent_back)!, review: LOG.review, approved: LOG.approved, all: HAS_SERVICE_LOG };
/** A visit not submitted is late the agency's hours after check-out (D-42). */
const lateAfter = (hours: number) => sql`${visits.checkOutAt} < now() - make_interval(hours => ${hours}::int)`;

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
  // All is every one, however old, the newest first, a page at a time (D-139).
  // Approved and All narrow to one individual with ?client.
  r.get("/me/service-logs", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your service logs");
    const view = SERVICE_LOG_VIEWS.find((v) => v === c.req.query("view")) ?? "todo";
    const asked = c.req.query("client");
    const body = await inTenant(c, async (tx): Promise<MyServiceLogs> => {
      const { submitOverdueHours: hours } = await agencyRules(tx);
      const late = and(LOG.unsubmitted, lateAfter(hours))!;
      const GROUP: Record<ServiceLogGroup, SQL> = { sent_back: LOG.sent_back, late, to_submit: and(LOG.unsubmitted, not(lateAfter(hours)))!, review: LOG.review, approved: LOG.approved };
      const n = (g: ServiceLogGroup) => sql<number>`(count(*) filter (where ${GROUP[g]}))::int`;
      const [counts] = await tx
        .select({ sent_back: n("sent_back"), late: n("late"), to_submit: n("to_submit"), review: n("review"), approved: n("approved") })
        .from(visits)
        .where(eq(visits.staffId, me));
      const mine = and(eq(visits.staffId, me), VIEW[view]);
      const clients =
        view === "approved" || view === "all"
          ? await tx
              .selectDistinct({ id: clientsTable.id, firstName: clientsTable.firstName, lastName: clientsTable.lastName })
              .from(visits)
              .innerJoin(clientsTable, eq(clientsTable.id, visits.clientId))
              .where(mine)
              .orderBy(clientsTable.firstName, clientsTable.lastName)
          : [];
      const client = clients.some((x) => x.id === asked) ? asked! : null;
      const narrowed = and(mine, client ? eq(visits.clientId, client) : undefined);
      const paged = view === "all" ? await serviceLogPage(tx, narrowed, pageAsked(c.req.query("page"))) : null;
      const found = paged?.rows ?? (await rowsQuery(tx, narrowed));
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
      const groupOf = (v: VisitSummary): ServiceLogGroup =>
        v.status === "sent_back" ? "sent_back" : v.status === "submitted" ? "review" : v.status !== "in_progress" ? "approved" : fact.get(v.id)!.late ? "late" : "to_submit";
      const items: MyServiceLogRow[] = [];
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
      // Owed ones run in their groups' order, oldest first in each; approved, the newest first.
      if (view === "todo") items.sort((a, b) => SERVICE_LOG_GROUPS.indexOf(a.group) - SERVICE_LOG_GROUPS.indexOf(b.group));
      if (view === "approved") items.reverse();
      const [reviewer = null] = await tx
        .select({ id: staff.id, name: staff.name })
        .from(staff)
        .where(sql`${staff.id} = (select s.supervisor_id from app.staff s where s.id = ${me})`);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: `my_service_logs:${view}`, count: items.length }));
      return { view, counts: counts!, items, page: paged?.page ?? 1, total: paged?.total ?? items.length, today: await todayOf(tx), reviewer, clients, client };
    });
    return c.json(body);
  });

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
