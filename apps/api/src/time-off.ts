// PTO-01 to PTO-05 (D-74, D-112): time off. A person asks for whole days, or
// part of one day, on the agency's clock. Their supervisor, Operations or the
// Owner approves or declines it; nobody decides their own. Approved time off
// shows on Visits and the calendar, booking a visit in it asks first (and a
// repeating booking skips it), and the visits already booked in it are listed
// to move. Approved paid time off is paid day by day in the pay export under
// its kind's earning code (payroll.ts). Tendline keeps no balances.
import { Hono, type Context } from "hono";
import { and, asc, eq, sql, type SQL } from "drizzle-orm";
import { auditEvents, notifications, timeOff, timeOffKinds, withTenant, type Db, type Tx } from "@tendline/db";
import {
  DEFAULT_TIME_OFF_KINDS,
  DEFAULT_TIME_OFF_PAY,
  ROLE_ACCESS,
  TIME_NOTE_MAX,
  TIME_OFF_DAYS_BACK,
  TIME_OFF_MAX_DAYS,
  TIME_OFF_REVIEW_VIEWS,
  listSort,
  TIME_OFF_SORTS,
  timeOffSortStart,
  type MyTimeOff,
  type StaffRole,
  type TimeOff,
  type TimeOffCalendar,
  type TimeOffInput,
  type TimeOffKind,
  type TimeOffKindInput,
  type TimeOffReview,
  type TimeOffReviewView,
  type WhoIsOff,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { viewPage } from "./all-page.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { asBody, clock, id as idOf, Invalid, isoDate, optionalText, requiredText } from "./parse.ts";
import { addDays, agencyZone } from "./time.ts";
import { earningCode, reviewScope } from "./time-entries.ts";

const NOT_FOUND = "No time off with that ID";
const KIND_NOT_FOUND = "No kind of time off with that ID";
const NAME_MAX = 60;
/** The longest stretch the company calendar may ask about at once. */
const WHO_IS_OFF_DAYS = 62;

// --- Kinds -------------------------------------------------------------------

type KindRow = typeof timeOffKinds.$inferSelect;
const kindOut = (k: KindRow): TimeOffKind => ({ id: k.id, code: k.code, name: k.name, nameEs: k.nameEs, paid: k.paid, earningCode: k.earningCode, active: k.active });

/** PTO-01: an agency starts with Tendline's default kinds, made the first time anyone needs the list. */
export async function ensureTimeOffKinds(tx: Tx): Promise<void> {
  const [any] = await tx.select({ id: timeOffKinds.id }).from(timeOffKinds).limit(1);
  if (any) return;
  await tx
    .insert(timeOffKinds)
    .values(DEFAULT_TIME_OFF_KINDS.map((code, sort) => ({ code, paid: DEFAULT_TIME_OFF_PAY[code] !== null, earningCode: DEFAULT_TIME_OFF_PAY[code], sort })))
    .onConflictDoNothing();
}

async function allKinds(tx: Tx, activeOnly: boolean): Promise<TimeOffKind[]> {
  await ensureTimeOffKinds(tx);
  const rows = await tx
    .select()
    .from(timeOffKinds)
    .where(activeOnly ? eq(timeOffKinds.active, true) : undefined)
    .orderBy(asc(timeOffKinds.sort), asc(timeOffKinds.createdAt));
  return rows.map(kindOut);
}

function parseKind(raw: unknown, creating: boolean): TimeOffKindInput {
  const b = asBody(raw);
  const out: TimeOffKindInput = {};
  if (creating || b.name !== undefined) out.name = creating ? requiredText(b.name, "Name", 1, NAME_MAX) : optionalText(b.name, "Name", NAME_MAX);
  if (b.nameEs !== undefined) out.nameEs = optionalText(b.nameEs, "Spanish name", NAME_MAX);
  if (creating || b.paid !== undefined) {
    if (typeof b.paid !== "boolean") throw new Invalid("Say whether it is paid");
    out.paid = b.paid;
  }
  if (b.earningCode !== undefined) out.earningCode = b.earningCode === null || b.earningCode === "" ? null : earningCode(b.earningCode);
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    out.active = b.active;
  }
  return out;
}

// --- Requests ----------------------------------------------------------------

function parseRequest(raw: unknown): TimeOffInput {
  const b = asBody(raw);
  const out: TimeOffInput = {
    kindId: idOf(b.kindId, "Kind"),
    firstDay: isoDate(b.firstDay, "First day"),
    lastDay: isoDate(b.lastDay, "Last day"),
    start: b.start === undefined || b.start === null || b.start === "" ? null : clock(b.start, "From"),
    end: b.end === undefined || b.end === null || b.end === "" ? null : clock(b.end, "To"),
    note: optionalText(b.note, "Note", TIME_NOTE_MAX),
  };
  if (out.lastDay < out.firstDay) throw new Invalid("The last day must be on or after the first day");
  if (out.lastDay > addDays(out.firstDay, TIME_OFF_MAX_DAYS - 1)) throw new Invalid(`Ask for at most ${TIME_OFF_MAX_DAYS} days at once`);
  if ((out.start === null) !== (out.end === null)) throw new Invalid("For part of a day, give both times");
  if (out.start) {
    if (out.firstDay !== out.lastDay) throw new Invalid("Part of a day is for one day: make the first and last day the same");
    if (out.end! <= out.start) throw new Invalid("The end must be after the start");
  }
  return out;
}

/** When a request starts and ends, on the agency's clock (the session TimeZone). `t` is the time_off row's alias. */
const offFrom = (t: string) => sql.raw(`(${t}.first_day + coalesce(${t}.part_start, time '00:00'))::timestamptz`);
const offTo = (t: string) => sql.raw(`(case when ${t}.part_end is null then (${t}.last_day + 1)::timestamptz else (${t}.first_day + ${t}.part_end)::timestamptz end)`);

/**
 * PTO-05 (D-112): the hours one day of a paid request pays: a part day's hours,
 * else the person's scheduled hours on that weekday, as they were when it was
 * approved (as they are now until then). A holiday pays none.
 */
const dayHoursOf = (t: string, d: string) =>
  sql.raw(`(case when ${t}.part_start is not null then extract(epoch from (${t}.part_end - ${t}.part_start)) / 3600
    when exists (select 1 from app.holidays h where h.day = ${d}::date) then 0
    else (coalesce(${t}.day_hours, app.day_off_hours(${t}.staff_id)))[extract(isodow from ${d})::int] end)::float8`);

/** PTO-05: the hours a request pays: each day as it was paid, or as it would be. Unpaid kinds pay none. */
const hoursOf = (t: string, k: string) =>
  sql`(case when not ${sql.raw(k)}.paid then 0 else (
    select sum(coalesce(p.hours::float8, ${dayHoursOf(t, "d")}))
      from generate_series(${sql.raw(t)}.first_day, ${sql.raw(t)}.last_day, interval '1 day') d
      left join app.time_off_paid p on p.time_off_id = ${sql.raw(t)}.id and p.day = d::date) end)::float8`;

interface Row extends Record<string, unknown> {
  id: string;
  staff_id: string;
  staff_name: string;
  kind: KindRow & { name_es: string | null; earning_code: string | null };
  first_day: string;
  last_day: string;
  part_start: string | null;
  part_end: string | null;
  note: string | null;
  status: TimeOff["status"];
  decided_by: string | null;
  decider_name: string | null;
  decided_on: string | null;
  decision_note: string | null;
  hours: number;
  paid: boolean;
  to_move: Array<{ id: string; at: string }>;
}

/** The requests matching `where` (written against the alias t), shaped, newest first. */
async function requests(tx: Tx, where: SQL, order: "newest" | "oldest" | SQL = "newest", limit = 500, offset = 0): Promise<TimeOff[]> {
  const rows = await tx.execute<Row>(sql`
    select t.id, t.staff_id, s.name as staff_name, row_to_json(k) as kind, t.first_day::text, t.last_day::text,
      to_char(t.part_start, 'HH24:MI') as part_start, to_char(t.part_end, 'HH24:MI') as part_end, t.note, t.status,
      t.decided_by, d.name as decider_name, to_char(t.decided_at at time zone app.viewer_zone(), 'YYYY-MM-DD') as decided_on, t.decision_note,
      ${hoursOf("t", "k")} as hours,
      exists (select 1 from app.time_off_paid p where p.time_off_id = t.id) as paid,
      case when t.status in ('requested', 'approved') then coalesce((
        select json_agg(json_build_object('id', v.id, 'at', to_char(v.scheduled_start at time zone app.viewer_zone(), 'YYYY-MM-DD"T"HH24:MI')) order by v.scheduled_start)
        from app.visits v
        where v.staff_id = t.staff_id and v.status = 'scheduled' and v.scheduled_start < ${offTo("t")} and v.scheduled_end > ${offFrom("t")}
      ), '[]'::json) else '[]'::json end as to_move
    from app.time_off t
    join app.time_off_kinds k on k.id = t.kind_id
    join app.staff s on s.id = t.staff_id
    left join app.staff d on d.id = t.decided_by
    where ${where}
    order by ${order === "newest" ? sql`t.first_day desc, t.created_at desc` : order === "oldest" ? sql`t.first_day, t.created_at` : order}
    limit ${limit} offset ${offset}`);
  return rows.map((r) => ({
    id: r.id,
    staff: { id: r.staff_id, name: r.staff_name },
    kind: { id: r.kind.id, code: r.kind.code, name: r.kind.name, nameEs: r.kind.name_es, paid: r.kind.paid, earningCode: r.kind.earning_code, active: r.kind.active },
    firstDay: r.first_day,
    lastDay: r.last_day,
    part: r.part_start && r.part_end ? { start: r.part_start, end: r.part_end } : null,
    note: r.note,
    status: r.status,
    decided: r.decided_on ? { by: r.decided_by && r.decider_name ? { id: r.decided_by, name: r.decider_name } : null, on: r.decided_on, note: r.decision_note } : null,
    hours: Math.round(Number(r.hours) * 100) / 100,
    paid: r.paid,
    toMove: r.to_move.map((v) => ({ id: v.id, day: v.at.slice(0, 10), start: v.at.slice(11, 16) })),
  }));
}

const today = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select current_date::text as d`))[0]!.d;

/** PTO-01: the checks every request runs. */
async function checkRequest(tx: Tx, staffId: string, input: TimeOffInput): Promise<void> {
  const [kind] = await tx.select({ active: timeOffKinds.active }).from(timeOffKinds).where(eq(timeOffKinds.id, input.kindId));
  if (!kind) throw new Invalid("Choose a kind of time off");
  if (!kind.active) throw new Invalid("That kind of time off is switched off. Choose another");
  if (input.firstDay < addDays(await today(tx), -TIME_OFF_DAYS_BACK)) throw new Invalid(`Ask within ${TIME_OFF_DAYS_BACK} days of the first day. For older time off, ask the office`);
  // One person's requests wait for each other, so two at once can't both miss the overlap.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('time-off:' || ${staffId}))`);
  const from = input.start ? sql`(${input.firstDay}::date + ${input.start}::time)::timestamptz` : sql`(${input.firstDay}::date)::timestamptz`;
  const to = input.end ? sql`(${input.firstDay}::date + ${input.end}::time)::timestamptz` : sql`(${input.lastDay}::date + 1)::timestamptz`;
  const [clash] = await tx.execute<{ first_day: string; last_day: string }>(sql`
    select t.first_day::text, t.last_day::text from app.time_off t
    where t.staff_id = ${staffId} and t.status in ('requested', 'approved')
      and ${offFrom("t")} < ${to} and ${offTo("t")} > ${from}
    limit 1`);
  if (clash) {
    const when = clash.first_day === clash.last_day ? clash.first_day : `${clash.first_day} to ${clash.last_day}`;
    throw new Invalid(`You already asked for time off on ${when}. Take that back first to change it`);
  }
}

/** The requests a reader decides: everyone's or their team's, never their own (as TIME-03). */
const scopeOf = (roles: readonly StaffRole[], me: string | null) => reviewScope(roles, me, sql`t.staff_id`) ?? sql`true`;

/** PTO-04: whose time off the calendar shows: what the reader decides, and their own. */
function calendarScope(roles: readonly StaffRole[], me: string | null): SQL {
  const all = roles.some((r) => ROLE_ACCESS.staff_time[r]?.can.includes("approve") && !ROLE_ACCESS.staff_time[r]?.scope);
  if (all) return sql`true`;
  return me ? sql`(t.staff_id = ${me} or t.staff_id in (select s.id from app.staff s where s.supervisor_id = ${me}))` : sql`false`;
}

const VIEW_WHERE: Record<TimeOffReviewView, SQL> = {
  waiting: sql`t.status = 'requested'`,
  approved: sql`t.status = 'approved' and t.last_day >= current_date - 31`,
  declined: sql`t.status = 'declined' and t.decided_at > now() - interval '31 days'`,
  all: sql`true`,
};

/** PTO-03: words for a booking that falls in the person's approved time off; null when it does not. */
export async function timeOffWarning(tx: Tx, staffId: string, from: SQL, to: SQL): Promise<string | null> {
  const [hit] = await tx.execute<{ name: string; first_day: string; last_day: string; part_start: string | null; part_end: string | null }>(sql`
    select s.name, t.first_day::text, t.last_day::text, to_char(t.part_start, 'HH24:MI') as part_start, to_char(t.part_end, 'HH24:MI') as part_end
    from app.time_off t join app.staff s on s.id = t.staff_id
    where t.staff_id = ${staffId} and t.status = 'approved' and ${offFrom("t")} < (${to}) and ${offTo("t")} > (${from})
    limit 1`);
  if (!hit) return null;
  const when = hit.part_start ? `from ${hit.part_start} to ${hit.part_end} that day` : hit.first_day === hit.last_day ? "that day" : `from ${hit.first_day} to ${hit.last_day}`;
  return `${hit.name} has approved time off ${when}.`;
}

/** PTO-03, PTO-04: approved time off between two agency days, names only (never the kind or the note). */
export async function whoIsOff(tx: Tx, from: string, to: string): Promise<WhoIsOff["items"]> {
  const rows = await tx.execute<{ staff_id: string; name: string; first_day: string; last_day: string; part_start: string | null; part_end: string | null }>(sql`
    select t.staff_id, s.name, t.first_day::text, t.last_day::text, to_char(t.part_start, 'HH24:MI') as part_start, to_char(t.part_end, 'HH24:MI') as part_end
    from app.time_off t join app.staff s on s.id = t.staff_id
    where t.status = 'approved' and s.active and t.first_day <= ${to}::date and t.last_day >= ${from}::date
    order by t.first_day, s.name`);
  return rows.map((r) => ({ staff: { id: r.staff_id, name: r.name }, firstDay: r.first_day, lastDay: r.last_day, part: r.part_start && r.part_end ? { start: r.part_start, end: r.part_end } : null }));
}

/** PTO-05: approved paid time off not paid yet, one item a day that pays any hours, on or before the period's last day. */
export async function unpaidTimeOff(tx: Tx, endsOn: string): Promise<Array<{ id: string; staffId: string; name: string; day: string; payCode: string; hours: number }>> {
  const rows = await tx.execute<{ id: string; staff_id: string; name: string; day: string; pay_code: string; hours: number }>(sql`
    select t.id, t.staff_id, st.name, d::date::text as day, k.earning_code as pay_code, x.hours
    from app.time_off t
    join app.staff st on st.id = t.staff_id
    join app.time_off_kinds k on k.id = t.kind_id
    cross join generate_series(t.first_day, t.last_day, interval '1 day') d
    cross join lateral (select ${dayHoursOf("t", "d")} as hours) x
    where t.status = 'approved' and k.paid and x.hours > 0
      and d::date <= ${endsOn}::date
      and d::date >= (select min(pp.starts_on) from app.pay_periods pp)
      and not exists (select 1 from app.time_off_paid p where p.time_off_id = t.id and p.day = d::date)`);
  return rows.map((r) => ({ id: r.id, staffId: r.staff_id, name: r.name, day: r.day, payCode: r.pay_code, hours: Number(r.hours) }));
}

export function timeOffRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // PTO-01, PTO-04: the person's own requests and history, and the kinds they may ask for.
  r.get("/me/time-off", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to see your time off");
    const body: MyTimeOff = await inTenant(c, async (tx) => {
      const items = await requests(tx, sql`t.staff_id = ${me} and t.last_day >= current_date - 365`);
      const [z] = await tx.execute<{ zone: string }>(sql`select ${agencyZone} as zone`);
      return { items, kinds: await allKinds(tx, true), today: await today(tx), zone: z!.zone };
    });
    return c.json(body);
  });

  r.post("/me/time-off", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to ask for time off");
    const input = parseRequest(await c.req.json().catch(() => null));
    const made = await inTenant(c, async (tx) => {
      await checkRequest(tx, me, input);
      const [row] = await tx
        .insert(timeOff)
        .values({ staffId: me, kindId: input.kindId, firstDay: input.firstDay, lastDay: input.lastDay, partStart: input.start ?? null, partEnd: input.end ?? null, note: input.note ?? null })
        .returning({ id: timeOff.id });
      await tx.insert(auditEvents).values(audit(c, "create", "time_off", row!.id, null, { kind: input.kindId }));
      return (await requests(tx, sql`t.id = ${row!.id}`))[0]!;
    });
    return c.json(made, 201);
  });

  // PTO-01: take back a request not decided, or approved time off not paid yet.
  r.post("/me/time-off/:id/withdraw", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      const [t] = await tx.select().from(timeOff).where(and(eq(timeOff.id, id), eq(timeOff.staffId, me))).for("update");
      if (!t) return null;
      if (t.status === "withdrawn" || t.status === "declined") throw new Invalid(t.status === "withdrawn" ? "This time off is already taken back" : "This time off was declined");
      const [paid] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.time_off_paid where time_off_id = ${id}`);
      if (paid!.n > 0) throw new Invalid("Part of this time off was paid in an exported pay period. Ask the office");
      await tx.update(timeOff).set({ status: "withdrawn", decidedBy: null, decidedAt: null, updatedAt: sql`now()` }).where(eq(timeOff.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "time_off", id, null, { status: "withdrawn" }));
      return (await requests(tx, sql`t.id = ${id}`))[0]!;
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // PTO-02: requests the reader decides, by view; waiting ones oldest first.
  r.get("/time-off", async (c) => {
    const view = (TIME_OFF_REVIEW_VIEWS as readonly string[]).includes(c.req.query("view") ?? "") ? (c.req.query("view") as TimeOffReviewView) : "waiting";
    const who = c.req.query("staff");
    const person = who && UUID.test(who) ? who : null;
    const body: TimeOffReview = await inTenant(c, async (tx) => {
      const scope = scopeOf(c.var.roles, c.var.userId);
      const [n] = await tx.execute<Record<TimeOffReviewView, number>>(sql`
        select (count(*) filter (where ${VIEW_WHERE.waiting}))::int as waiting,
          (count(*) filter (where ${VIEW_WHERE.approved}))::int as approved,
          (count(*) filter (where ${VIEW_WHERE.declined}))::int as declined,
          count(*)::int as "all"
        from app.time_off t where ${scope}`);
      const where = sql`${scope} and ${VIEW_WHERE[view]}${person ? sql` and t.staff_id = ${person}::uuid` : sql``}`;
      const total = person ? (await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.time_off t where ${where}`))[0]!.n : n![view];
      const { page, limit, offset } = viewPage(c, view, total);
      const sort = listSort(c.req.query("sort"), TIME_OFF_SORTS, timeOffSortStart(view));
      const by = { person: sql`lower(s.name)`, days: sql`t.first_day`, kind: sql`lower(coalesce(k.name, k.code::text))`, hours: hoursOf("t", "k"), status: sql`t.status::text` }[sort.key];
      const items = await requests(tx, where, c.req.query("size") ? sql`${by} ${sql.raw(sort.down ? "desc" : "asc")}, t.first_day desc, t.created_at desc` : view === "waiting" ? "oldest" : "newest", limit, offset);
      const people = [...(await tx.execute<{ id: string; name: string }>(sql`select distinct s.id, s.name from app.time_off t join app.staff s on s.id = t.staff_id where ${scope} order by s.name`))].map((p) => ({ id: p.id, name: p.name }));
      return { items, people, total, counts: { waiting: n!.waiting, approved: n!.approved, declined: n!.declined, all: n!.all }, page };
    });
    return c.json(body);
  });

  /** One request the reader may decide, locked; null when it is not there or not theirs to decide. */
  async function decidable(c: Context<Env>, tx: Tx, id: string) {
    const [t] = await tx.execute<{ id: string; staff_id: string; status: string }>(sql`
      select t.id, t.staff_id, t.status from app.time_off t where t.id = ${id} and ${scopeOf(c.var.roles, c.var.userId)} for update`);
    if (!t) return null;
    if (t.status !== "requested") throw new Invalid(t.status === "withdrawn" ? "This request was taken back" : "This request is already decided");
    return t;
  }

  // PTO-02: approve. The asker hears it; nothing else is in the notice. The hours
  // it pays are kept as approved, whatever the person's hours become (PTO-05).
  r.post("/time-off/:id/approve", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      const t = await decidable(c, tx, id);
      if (!t) return null;
      await tx.update(timeOff).set({ status: "approved", decidedBy: c.var.userId, decidedAt: sql`now()`, decisionNote: null, dayHours: sql`app.day_off_hours(${timeOff.staffId})`, updatedAt: sql`now()` }).where(eq(timeOff.id, id));
      await tx.insert(notifications).values({ staffId: t.staff_id, kind: "time_off_approved", entityId: id, dedupeKey: `time_off_approved:${id}` });
      await tx.insert(auditEvents).values(audit(c, "update", "time_off", id, null, { status: "approved" }));
      return (await requests(tx, sql`t.id = ${id}`))[0]!;
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // PTO-02: decline with the reason.
  r.post("/time-off/:id/decline", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const note = requiredText(asBody(await c.req.json().catch(() => null)).note, "Reason", 1, TIME_NOTE_MAX);
    const out = await inTenant(c, async (tx) => {
      const t = await decidable(c, tx, id);
      if (!t) return null;
      await tx.update(timeOff).set({ status: "declined", decidedBy: c.var.userId, decidedAt: sql`now()`, decisionNote: note, updatedAt: sql`now()` }).where(eq(timeOff.id, id));
      await tx.insert(notifications).values({ staffId: t.staff_id, kind: "time_off_declined", entityId: id, dedupeKey: `time_off_declined:${id}` });
      await tx.insert(auditEvents).values(audit(c, "update", "time_off", id, null, { status: "declined" }));
      return (await requests(tx, sql`t.id = ${id}`))[0]!;
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // PTO-04: a month of approved time off, by day, for those who decide it.
  r.get("/time-off/calendar", async (c) => {
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(c.req.query("month") ?? "") ? c.req.query("month")! : null;
    const body: TimeOffCalendar = await inTenant(c, async (tx) => {
      const now = await today(tx);
      const m = month ?? now.slice(0, 7);
      const rows = await tx.execute<{ day: string; staff_id: string; name: string; part_start: string | null; part_end: string | null; kind: KindRow & { name_es: string | null; earning_code: string | null } }>(sql`
        select d::date::text as day, t.staff_id, s.name, to_char(t.part_start, 'HH24:MI') as part_start, to_char(t.part_end, 'HH24:MI') as part_end, row_to_json(k) as kind
        from app.time_off t
        join app.staff s on s.id = t.staff_id
        join app.time_off_kinds k on k.id = t.kind_id
        cross join generate_series(greatest(t.first_day, ${`${m}-01`}::date), least(t.last_day, (${`${m}-01`}::date + interval '1 month' - interval '1 day')::date), interval '1 day') d
        where t.status = 'approved' and ${calendarScope(c.var.roles, c.var.userId)}
          and t.first_day < ${`${m}-01`}::date + interval '1 month' and t.last_day >= ${`${m}-01`}::date
        order by d, s.name`);
      const days = new Map<string, TimeOffCalendar["days"][number]>();
      for (const r of rows) {
        const entry = days.get(r.day) ?? { day: r.day, off: [] };
        entry.off.push({
          staff: { id: r.staff_id, name: r.name },
          part: r.part_start && r.part_end ? { start: r.part_start, end: r.part_end } : null,
          kind: { id: r.kind.id, code: r.kind.code, name: r.kind.name, nameEs: r.kind.name_es, paid: r.kind.paid, earningCode: r.kind.earning_code, active: r.kind.active },
        });
        days.set(r.day, entry);
      }
      return { month: m, days: [...days.values()], today: now };
    });
    return c.json(body);
  });

  // CONTENT-09, PTO-04: who is off, for the company calendar. Any staff member; names only.
  r.get("/time-off/who-is-off", async (c) => {
    const from = isoDate(c.req.query("from"), "From");
    const to = isoDate(c.req.query("to"), "To");
    if (to < from) throw new Invalid("To must be on or after from");
    if (to > addDays(from, WHO_IS_OFF_DAYS - 1)) throw new Invalid(`Ask for at most ${WHO_IS_OFF_DAYS} days at once`);
    const body: WhoIsOff = { items: await inTenant(c, (tx) => whoIsOff(tx, from, to)) };
    return c.json(body);
  });

  // PTO-01: the agency's kinds of time off, switched off ones too.
  r.get("/settings/time-off-kinds", async (c) => c.json({ items: await inTenant(c, (tx) => allKinds(tx, false)) }));

  r.post("/settings/time-off-kinds", async (c) => {
    const input = parseKind(await c.req.json().catch(() => null), true);
    if (input.paid && !input.earningCode) throw new Invalid("A paid kind needs the earning code it is paid under");
    const made = await inTenant(c, async (tx) => {
      await ensureTimeOffKinds(tx);
      const [last] = await tx.select({ sort: sql<number>`coalesce(max(${timeOffKinds.sort}), 0)::int` }).from(timeOffKinds);
      const [row] = await tx
        .insert(timeOffKinds)
        .values({ name: input.name!, nameEs: input.nameEs ?? null, paid: input.paid!, earningCode: input.paid ? input.earningCode! : null, active: input.active ?? true, sort: last!.sort + 1 })
        .returning();
      await tx.insert(auditEvents).values(audit(c, "create", "time_off_kind", row!.id, null, { paid: row!.paid }));
      return kindOut(row!);
    });
    return c.json(made, 201);
  });

  r.patch("/settings/time-off-kinds/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", KIND_NOT_FOUND);
    const input = parseKind(await c.req.json().catch(() => null), false);
    const out = await inTenant(c, async (tx) => {
      const [k] = await tx.select().from(timeOffKinds).where(eq(timeOffKinds.id, id)).for("update");
      if (!k) return null;
      if (input.name === null && !k.code) throw new Invalid("Enter the name");
      const paid = input.paid ?? k.paid;
      const code = input.earningCode !== undefined ? input.earningCode : k.earningCode;
      if (paid && !code) throw new Invalid("A paid kind needs the earning code it is paid under");
      const [row] = await tx
        .update(timeOffKinds)
        .set({ ...input, earningCode: paid ? code : null })
        .where(eq(timeOffKinds.id, id))
        .returning();
      await tx.insert(auditEvents).values(audit(c, "update", "time_off_kind", id, null, { fields: Object.keys(input) }));
      return kindOut(row!);
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", KIND_NOT_FOUND);
  });

  return r;
}

/** PTO-02: requests waiting for this reader, for the sidebar badge. */
export async function timeOffToApprove(tx: Tx, roles: readonly StaffRole[], me: string | null): Promise<number> {
  const [n] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.time_off t where t.status = 'requested' and ${scopeOf(roles, me)}`);
  return n!.n;
}
