// The consultant app's own lists (NAV-15, D-91): the schedule, session notes,
// and mileage and expenses of the signed-in person, whatever role they hold.
// Everyone reads only their own here. Reads that name clients are audited.
import { Hono, type Context } from "hono";
import { and, eq, inArray, isNotNull, isNull, ne, not, or, sql, type SQL } from "drizzle-orm";
import { auditEvents, facilitySessions, staff, visits, withTenant, type Db, type Tx } from "@tendline/db";
import { NOTE_GROUPS, NOTE_VIEWS, NOTES_APPROVED_DAYS, SCHEDULE_MAX_DAYS, type ExpenseCategory, type MyNoteRow, type MyNotes, type NoteGroup, type VisitSummary, type MySchedule, type MyStatus, type MyTravel, type NoteView, type TravelRow } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { sessionsWhere } from "./facility-sessions.ts";
import { type Env, fail, zoneOf } from "./http.ts";
import { agencyRules } from "./holidays.ts";
import { answeredOf } from "./session-notes.ts";
import { addDays, dayStart, local, mondayOf, split, viewerToday } from "./time.ts";
import { historyOf, rowsQuery, summaryOut } from "./visits.ts";

const isDay = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** A visit by where its note stands: checked out and not signed, sent back, waiting for the office, or done. */
const NOTE = {
  unsigned: and(eq(visits.status, "in_progress"), isNotNull(visits.checkOutAt))!,
  sent_back: eq(visits.status, "sent_back"),
  review: eq(visits.status, "submitted"),
  approved: and(inArray(visits.status, ["approved", "billed", "locked"]), sql`${visits.scheduledStart} > now() - make_interval(days => ${NOTES_APPROVED_DAYS}::int)`)!,
};
/** The notes a tab lists. */
const VIEW: Record<NoteView, SQL> = { todo: or(NOTE.unsigned, NOTE.sent_back)!, review: NOTE.review, approved: NOTE.approved };
/** An unsigned note is late the agency's hours after check-out (D-42). */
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
    if (!me) return c.json({ underWay: null, notes: 0 } satisfies MyStatus);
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
      return { underWay: visit ? { kind: "visit", minutes: visit.minutes } : session ? { kind: "session", minutes: session.minutes } : null, notes: owed!.n };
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

  // VISIT-19 (D-99): To do is every note owed, sent back first, then late, then
  // to finish; In review and Approved are the signed ones. Approved narrows to
  // one individual with ?client.
  r.get("/me/notes", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your session notes");
    const view = NOTE_VIEWS.find((v) => v === c.req.query("view")) ?? "todo";
    const asked = c.req.query("client");
    const body = await inTenant(c, async (tx): Promise<MyNotes> => {
      const { noteOverdueHours: hours } = await agencyRules(tx);
      const late = and(NOTE.unsigned, lateAfter(hours))!;
      const GROUP: Record<NoteGroup, SQL> = { sent_back: NOTE.sent_back, late, to_finish: and(NOTE.unsigned, not(lateAfter(hours)))!, review: NOTE.review, approved: NOTE.approved };
      const n = (g: NoteGroup) => sql<number>`(count(*) filter (where ${GROUP[g]}))::int`;
      const [counts] = await tx
        .select({ sent_back: n("sent_back"), late: n("late"), to_finish: n("to_finish"), review: n("review"), approved: n("approved") })
        .from(visits)
        .where(eq(visits.staffId, me));
      const rows = (await rowsQuery(tx, and(eq(visits.staffId, me), VIEW[view]))).map(summaryOut);
      const ids = rows.map((v) => v.id);
      // What each row says: its group, when it falls due, when it was signed and approved.
      const facts = ids.length
        ? await tx
            .select({
              id: visits.id,
              late: sql<boolean>`coalesce(${late}, false)`,
              due: local(sql`${visits.checkOutAt} + make_interval(hours => ${hours}::int)`),
              signed: local(sql`(select n.signed_at from app.session_notes n where n.visit_id = ${visits.id} order by n.version desc limit 1)`),
              approved: local(sql`(select a.decided_at from app.approvals a where a.visit_id = ${visits.id} and a.decision in ('approved', 'auto_approved') order by a.decided_at desc limit 1)`),
            })
            .from(visits)
            .where(inArray(visits.id, ids))
        : [];
      const fact = new Map(facts.map((x) => [x.id, x]));
      const groupOf = (v: VisitSummary): NoteGroup =>
        v.status === "sent_back" ? "sent_back" : v.status === "submitted" ? "review" : view === "approved" ? "approved" : fact.get(v.id)!.late ? "late" : "to_finish";
      const clients = view === "approved" ? [...new Map(rows.map((v) => [v.client.id, { id: v.client.id, firstName: v.client.firstName, lastName: v.client.lastName }])).values()].sort((a, b) => a.firstName.localeCompare(b.firstName) || a.lastName.localeCompare(b.lastName)) : [];
      const client = clients.some((x) => x.id === asked) ? asked! : null;
      const shown = rows.filter((v) => !client || v.client.id === client);
      const items: MyNoteRow[] = [];
      for (const v of shown) {
        const group = groupOf(v);
        const owed = group === "sent_back" || group === "late" || group === "to_finish";
        const f = fact.get(v.id)!;
        items.push({
          visit: v,
          group,
          answered: owed ? await answeredOf(tx, v.id) : null,
          dueAt: owed && group !== "sent_back" ? split(f.due) : null,
          sentBack: group === "sent_back" ? ((await historyOf(tx, v.id)).findLast((e) => e.decision === "sent_back") ?? null) : null,
          signedAt: owed && group !== "sent_back" ? null : split(f.signed),
          approvedAt: group === "approved" ? split(f.approved) : null,
        });
      }
      // Owed notes run in their groups' order, oldest first in each; approved, the newest first.
      if (view === "todo") items.sort((a, b) => NOTE_GROUPS.indexOf(a.group) - NOTE_GROUPS.indexOf(b.group));
      if (view === "approved") items.reverse();
      const [reviewer = null] = await tx
        .select({ id: staff.id, name: staff.name })
        .from(staff)
        .where(sql`${staff.id} = (select s.supervisor_id from app.staff s where s.id = ${me})`);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: `my_notes:${view}`, count: items.length }));
      return { view, counts: counts!, items, today: await todayOf(tx), reviewer, clients, client };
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
