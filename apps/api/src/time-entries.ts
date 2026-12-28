// TIME-01 to TIME-04 (D-70): paid time outside visits. A person logs work that
// is not a visit or a facility session, with its start and end on their own
// clock (D-26). It never overlaps their visits, sessions or other entries.
// Their supervisor, Operations or the Owner approves it or sends it back; the
// person never approves their own. Approved time joins the next pay export
// under its kind's earning code (payroll.ts) and is then locked (0121).
import { Hono, type Context } from "hono";
import { alias } from "drizzle-orm/pg-core";
import { and, asc, desc, eq, gte, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import { auditEvents, clients, notifications, staff, timeEntries, timeKinds, withTenant, type Db, type Tx } from "@tendline/db";
import {
  DEFAULT_TIME_EARNING_CODES,
  DEFAULT_TIME_KINDS,
  EARNING_CODE,
  ROLE_ACCESS,
  TIME_ENTRY_DAYS_BACK,
  TIME_ENTRY_MAX_HOURS,
  TIME_NOTE_MAX,
  TIME_REVIEW_VIEWS,
  listSort,
  TIME_REVIEW_SORT_START,
  TIME_REVIEW_SORTS,
  TIME_WEEKS_BACK,
  type MyTime,
  type MyWeek,
  type PrivatePayService,
  type StaffRole,
  type TimeEntry,
  type TimeEntryInput,
  type TimeKind,
  type TimeKindInput,
  type TimeReview,
  type TimeReviewView,
  type WeekVisit,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { viewPage } from "./all-page.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { asBody, clock, id as idOf, Invalid, isoDate, optionalText, requiredText } from "./parse.ts";
import { addDays, at, dayStart, local, minutesApart, mondayOf, split, viewerToday } from "./time.ts";

const NOT_FOUND = "No time entry with that ID";
const KIND_NOT_FOUND = "No kind of time with that ID";
const NAME_MAX = 60;

// --- Kinds -------------------------------------------------------------------

type KindRow = typeof timeKinds.$inferSelect;
const kindOut = (k: KindRow): TimeKind => ({ id: k.id, code: k.code, name: k.name, nameEs: k.nameEs, earningCode: k.earningCode, active: k.active });

/** TIME-01: an agency starts with Tendline's default kinds, made the first time anyone needs the list. */
export async function ensureTimeKinds(tx: Tx): Promise<void> {
  const [any] = await tx.select({ id: timeKinds.id }).from(timeKinds).limit(1);
  if (any) return;
  await tx
    .insert(timeKinds)
    .values(DEFAULT_TIME_KINDS.map((code, sort) => ({ code, earningCode: DEFAULT_TIME_EARNING_CODES[code], sort })))
    .onConflictDoNothing();
}

async function allKinds(tx: Tx, activeOnly: boolean): Promise<TimeKind[]> {
  await ensureTimeKinds(tx);
  const rows = await tx
    .select()
    .from(timeKinds)
    .where(activeOnly ? eq(timeKinds.active, true) : undefined)
    .orderBy(asc(timeKinds.sort), asc(timeKinds.createdAt));
  return rows.map(kindOut);
}

export function earningCode(v: unknown): string {
  if (typeof v !== "string" || !EARNING_CODE.test(v.trim())) throw new Invalid("Earning code must be 1 to 20 letters, digits, dashes or underscores");
  return v.trim();
}

function parseKind(raw: unknown, creating: boolean): TimeKindInput {
  const b = asBody(raw);
  const out: TimeKindInput = {};
  if (creating || b.name !== undefined) out.name = creating ? requiredText(b.name, "Name", 1, NAME_MAX) : optionalText(b.name, "Name", NAME_MAX);
  if (b.nameEs !== undefined) out.nameEs = optionalText(b.nameEs, "Spanish name", NAME_MAX);
  if (creating || b.earningCode !== undefined) out.earningCode = earningCode(b.earningCode);
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    out.active = b.active;
  }
  return out;
}

// --- Entries -----------------------------------------------------------------

function parseEntry(raw: unknown): TimeEntryInput {
  const b = asBody(raw);
  const out: TimeEntryInput = {
    kindId: idOf(b.kindId, "Kind"),
    clientId: b.clientId === undefined || b.clientId === null || b.clientId === "" ? null : idOf(b.clientId, "Individual"),
    day: isoDate(b.day, "Day"),
    start: clock(b.start, "Start"),
    end: clock(b.end, "End"),
    note: optionalText(b.note, "Note", TIME_NOTE_MAX),
  };
  if (out.end <= out.start) throw new Invalid("End must be after start");
  return out;
}

const decider = alias(staff, "decider");
const boss = alias(staff, "boss");
const supervisor = alias(staff, "supervisor");

/** The entries matching `where`, shaped, newest first. */
export async function entries(tx: Tx, where: SQL | undefined, limit = 500, offset = 0, order: SQL[] = []): Promise<TimeEntry[]> {
  const rows = await tx
    .select({
      e: timeEntries,
      k: timeKinds,
      name: staff.name,
      start: local(timeEntries.startsAt),
      end: local(timeEntries.endsAt),
      minutes: minutesApart(timeEntries.startsAt, timeEntries.endsAt),
      decidedOn: local(timeEntries.decidedAt),
      deciderName: decider.name,
      clientName: sql<string | null>`${clients.firstName} || ' ' || ${clients.lastName}`,
    })
    .from(timeEntries)
    .innerJoin(timeKinds, eq(timeKinds.id, timeEntries.kindId))
    .innerJoin(staff, eq(staff.id, timeEntries.staffId))
    .leftJoin(decider, eq(decider.id, timeEntries.decidedBy))
    // Client scope (0031) hides a client the reader may not see: the entry shows, the client does not.
    .leftJoin(clients, eq(clients.id, timeEntries.clientId))
    .where(where)
    .orderBy(...order, desc(timeEntries.startsAt))
    .limit(limit)
    .offset(offset);
  return rows.map((r) => {
    const s = split(r.start)!;
    return {
      id: r.e.id,
      staff: { id: r.e.staffId, name: r.name },
      kind: kindOut(r.k),
      client: r.e.clientId && r.clientName ? { id: r.e.clientId, name: r.clientName } : null,
      day: s.day,
      start: s.time,
      end: split(r.end)!.time,
      minutes: r.minutes ?? 0,
      note: r.e.note,
      status: r.e.status,
      decided: r.e.decidedAt
        ? { by: r.e.decidedBy && r.deciderName ? { id: r.e.decidedBy, name: r.deciderName } : null, on: split(r.decidedOn)!.day, note: r.e.decisionNote }
        : null,
      paid: r.e.payPeriodId !== null,
    };
  });
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * TIME-01 (D-101): the person's week, Monday to Sunday: the visits and
 * sessions they checked in to (to check-out, or to now while under way) and
 * their other work. `asked` is any day in the week; the week stays between
 * TIME_WEEKS_BACK weeks ago and this week.
 */
export async function weekOf(tx: Tx, me: string, today: string, asked: string | undefined): Promise<MyWeek> {
  const current = mondayOf(today);
  const first = addDays(current, -7 * TIME_WEEKS_BACK);
  const wanted = asked && DAY.test(asked) && !Number.isNaN(Date.parse(asked)) ? mondayOf(asked) : current;
  const monday = wanted > current ? current : wanted < first ? first : wanted;
  const from = dayStart(monday);
  const to = dayStart(monday, 7);
  const rows = await tx.execute<{ id: string; kind: WeekVisit["kind"]; name: string; service_name: string | null; session_service: PrivatePayService | null; start: string; end: string | null; minutes: number }>(sql`
    select * from (
      select v.id, 'visit' as kind, k.first_name || ' ' || k.last_name as name, vs.name as service_name, null::text as session_service,
        ${local(sql`v.check_in_at`)} as start, ${local(sql`v.check_out_at`)} as end,
        round(extract(epoch from (least(coalesce(v.check_out_at, now()), ${to}) - v.check_in_at)) / 60)::int as minutes, v.check_in_at as at
      from app.visits v join app.clients k on k.id = v.client_id
        join app.authorizations a on a.id = v.authorization_id join app.vendor_services vs on vs.id = a.vendor_service_id
      where v.staff_id = ${me} and v.status not in ('cancelled', 'missed') and v.check_in_at >= ${from} and v.check_in_at < ${to}
      union all
      select s.id, 'session', f.name, null, s.service,
        ${local(sql`s.check_in_at`)}, ${local(sql`s.check_out_at`)},
        round(extract(epoch from (least(coalesce(s.check_out_at, now()), ${to}) - s.check_in_at)) / 60)::int, s.check_in_at
      from app.facility_sessions s join app.facilities f on f.id = s.facility_id
      where s.staff_id = ${me} and s.status <> 'cancelled' and s.check_in_at >= ${from} and s.check_in_at < ${to}
    ) x order by x.at desc`);
  const visits = rows.map((r): WeekVisit => {
    const start = split(r.start)!;
    const end = split(r.end);
    return { id: r.id, kind: r.kind, name: r.name, serviceName: r.service_name, sessionService: r.session_service, day: start.day, start: start.time, end: end?.time ?? null, endDay: end && end.day !== start.day ? end.day : null, minutes: Math.max(0, r.minutes ?? 0) };
  });
  const entriesIn = await entries(tx, and(eq(timeEntries.staffId, me), gte(timeEntries.startsAt, from), sql`${timeEntries.startsAt} < ${to}`));
  return {
    monday,
    first,
    current,
    visits,
    entries: entriesIn,
    visitMinutes: visits.reduce((n, v) => n + v.minutes, 0),
    otherMinutes: entriesIn.filter((e) => e.status !== "sent_back").reduce((n, e) => n + e.minutes, 0),
  };
}

/**
 * TIME-02: what this stretch of a person's time would overlap: a visit or
 * facility session (by its check-in and check-out once it has them, else as
 * booked), or another entry of theirs. Null when nothing does.
 */
export async function workClash(tx: Tx, staffId: string, from: SQL, to: SQL, self?: string): Promise<string | null> {
  const [hit] = await tx.execute<{ what: string; starts: string; ends: string }>(sql`
    select * from (
      select 'a visit' as what, coalesce(v.check_in_at, v.scheduled_start) as s, coalesce(v.check_out_at, v.scheduled_end) as e
        from app.visits v where v.staff_id = ${staffId} and v.status not in ('cancelled', 'missed')
      union all
      select 'a facility session', coalesce(fs.check_in_at, fs.scheduled_start), coalesce(fs.check_out_at, fs.scheduled_end)
        from app.facility_sessions fs where fs.staff_id = ${staffId} and fs.status <> 'cancelled'
      union all
      select 'other time already logged', t.starts_at, t.ends_at
        from app.time_entries t where t.staff_id = ${staffId} ${self ? sql`and t.id <> ${self}` : sql``}
    ) w
    cross join lateral (select to_char(w.s at time zone app.viewer_zone(), 'HH24:MI') as starts, to_char(w.e at time zone app.viewer_zone(), 'HH24:MI') as ends) f
    where w.s < (${to}) and w.e > (${from})
    order by w.s
    limit 1`);
  return hit ? `This overlaps ${hit.what} from ${hit.starts} to ${hit.ends}. Change the times so they don't overlap` : null;
}

/** TIME-01: the checks every save of an entry runs; the moments it covers. */
async function checkEntry(tx: Tx, staffId: string, input: TimeEntryInput, self?: string): Promise<{ from: SQL; to: SQL }> {
  const [kind] = await tx.select({ active: timeKinds.active }).from(timeKinds).where(eq(timeKinds.id, input.kindId));
  if (!kind) throw new Invalid("Choose a kind of time");
  if (!kind.active) throw new Invalid("That kind of time is switched off. Choose another");
  if (input.clientId) {
    // Only a client the person may see (client scope, 0031).
    const [client] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, input.clientId));
    if (!client) throw new Invalid("Choose one of your individuals, or none");
  }
  const [when] = await tx.execute<{ today: string; future: boolean; hours: number }>(sql`
    select ${viewerToday} as today,
      ${at(input.day, input.end)} > now() + interval '5 minutes' as future,
      extract(epoch from (${at(input.day, input.end)} - ${at(input.day, input.start)})) / 3600 as hours`);
  if (input.day > when!.today || when!.future) throw new Invalid("Log time once it is done: the end is still to come");
  if (input.day < addDays(when!.today, -TIME_ENTRY_DAYS_BACK)) throw new Invalid(`Log time within ${TIME_ENTRY_DAYS_BACK} days. For older time, ask the office`);
  if (Number(when!.hours) > TIME_ENTRY_MAX_HOURS) throw new Invalid(`An entry can be at most ${TIME_ENTRY_MAX_HOURS} hours`);
  const from = at(input.day, input.start);
  const to = at(input.day, input.end);
  // One person's saves wait for each other, so two at once can't both miss the overlap.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('time:' || ${staffId}))`);
  const clash = await workClash(tx, staffId, from, to, self);
  if (clash) throw new Invalid(clash);
  return { from, to };
}

/** Whose time the reader approves: everyone's, or only their supervisees' (a BCBA's own team). Never their own. */
export function reviewScope(roles: readonly StaffRole[], me: string | null, person: SQL = sql`${timeEntries.staffId}`): SQL | undefined {
  // A role that approves with no scope approves everyone's (Owner, Operations); a scoped one, its own team (BCBA).
  const all = roles.some((r) => ROLE_ACCESS.staff_time[r]?.can.includes("approve") && !ROLE_ACCESS.staff_time[r]?.scope);
  const notMine = me ? ne(person, me) : undefined;
  if (all) return notMine;
  return me ? and(notMine, inArray(person, sql`(select s.id from app.staff s where s.supervisor_id = ${me})`)) : sql`false`;
}

const VIEW_WHERE: Record<TimeReviewView, SQL> = {
  waiting: sql`${timeEntries.status} = 'submitted'`,
  sent_back: sql`${timeEntries.status} = 'sent_back'`,
  approved: sql`${timeEntries.status} = 'approved' and ${timeEntries.decidedAt} > now() - interval '31 days'`,
  all: sql`true`,
};

export function timeEntryRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // TIME-01: the person's own time, and the kinds they may log.
  r.get("/me/time", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to see your time");
    const body: MyTime = await inTenant(c, async (tx) => {
      const [t] = await tx.execute<{ today: string }>(sql`select ${viewerToday} as today`);
      const today = t!.today;
      const items = await entries(tx, and(eq(timeEntries.staffId, me), gte(timeEntries.startsAt, at(addDays(today, -TIME_ENTRY_DAYS_BACK * 2), "00:00"))));
      const monday = mondayOf(today);
      const weekMinutes = items.filter((e) => e.day >= monday && e.status !== "sent_back").reduce((n, e) => n + e.minutes, 0);
      const mine = await tx
        .select({ id: clients.id, name: sql<string>`${clients.firstName} || ' ' || ${clients.lastName}` })
        .from(clients)
        .where(eq(clients.status, "active"))
        .orderBy(asc(clients.firstName), asc(clients.lastName));
      const sentBack = await entries(tx, and(eq(timeEntries.staffId, me), eq(timeEntries.status, "sent_back")), 50);
      const [boss] = await tx
        .select({ id: supervisor.id, name: supervisor.name })
        .from(staff)
        .innerJoin(supervisor, eq(supervisor.id, staff.supervisorId))
        .where(eq(staff.id, me));
      // The individuals to choose from are named, so this is a read of client data.
      if (mine.length) await tx.insert(auditEvents).values(audit(c, "view", "time_entry", null, null, { list: "mine", count: items.length }));
      return { items, kinds: await allKinds(tx, true), clients: mine, weekMinutes, today, week: await weekOf(tx, me, today, c.req.query("week")), sentBack, supervisor: boss ?? null };
    });
    return c.json(body);
  });

  r.post("/me/time", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 400, "VALIDATION", "Sign in to log time");
    const input = parseEntry(await c.req.json().catch(() => null));
    const made = await inTenant(c, async (tx) => {
      const { from, to } = await checkEntry(tx, me, input);
      const [row] = await tx
        .insert(timeEntries)
        .values({ staffId: me, kindId: input.kindId, clientId: input.clientId ?? null, startsAt: sql`${from}`, endsAt: sql`${to}`, note: input.note ?? null })
        .returning({ id: timeEntries.id });
      await tx.insert(auditEvents).values(audit(c, "create", "time_entry", row!.id, input.clientId ?? null, { kind: input.kindId }));
      return (await entries(tx, eq(timeEntries.id, row!.id)))[0]!;
    });
    return c.json(made, 201);
  });

  // TIME-01, TIME-03: fix an entry not yet approved. A change to one sent back sends it again.
  r.patch("/me/time/:id", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const input = parseEntry(await c.req.json().catch(() => null));
    const out = await inTenant(c, async (tx) => {
      const [e] = await tx.select().from(timeEntries).where(and(eq(timeEntries.id, id), eq(timeEntries.staffId, me))).for("update");
      if (!e) return null;
      if (e.status === "approved") throw new Invalid("This time is approved. Ask your supervisor to send it back to change it");
      const { from, to } = await checkEntry(tx, me, input, id);
      await tx
        .update(timeEntries)
        .set({ kindId: input.kindId, clientId: input.clientId ?? null, startsAt: sql`${from}`, endsAt: sql`${to}`, note: input.note ?? null, status: "submitted", decidedBy: null, decidedAt: null, updatedAt: sql`now()` })
        .where(eq(timeEntries.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "time_entry", id, input.clientId ?? e.clientId, { status: "submitted" }));
      return (await entries(tx, eq(timeEntries.id, id)))[0]!;
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TIME-01: take back an entry not yet approved.
  r.delete("/me/time/:id", async (c) => {
    const me = c.var.userId;
    const id = c.req.param("id");
    if (!me || !UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      const [e] = await tx.select({ status: timeEntries.status }).from(timeEntries).where(and(eq(timeEntries.id, id), eq(timeEntries.staffId, me))).for("update");
      if (!e) return false;
      if (e.status === "approved") throw new Invalid("This time is approved. Ask your supervisor to send it back to remove it");
      await tx.delete(timeEntries).where(eq(timeEntries.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "time_entry", id, null, { removed: true }));
      return true;
    });
    return out ? c.body(null, 204) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TIME-03: the time the reader approves, by view, oldest first while it waits.
  r.get("/time", async (c) => {
    const view = (TIME_REVIEW_VIEWS as readonly string[]).includes(c.req.query("view") ?? "") ? (c.req.query("view") as TimeReviewView) : "waiting";
    const who = c.req.query("staff");
    const person = who && UUID.test(who) ? who : null;
    const body: TimeReview = await inTenant(c, async (tx) => {
      const scope = reviewScope(c.var.roles, c.var.userId);
      const [n] = await tx
        .select({
          waiting: sql<number>`(count(*) filter (where ${VIEW_WHERE.waiting}))::int`,
          sent_back: sql<number>`(count(*) filter (where ${VIEW_WHERE.sent_back}))::int`,
          approved: sql<number>`(count(*) filter (where ${VIEW_WHERE.approved}))::int`,
          all: sql<number>`count(*)::int`,
        })
        .from(timeEntries)
        .where(scope);
      const where = and(scope, VIEW_WHERE[view], person ? eq(timeEntries.staffId, person) : undefined);
      const total = person ? (await tx.select({ n: sql<number>`count(*)::int` }).from(timeEntries).where(where))[0]!.n : n![view];
      const { page, limit, offset } = viewPage(c, view, total);
      const paged = !!c.req.query("size");
      const sort = listSort(c.req.query("sort"), TIME_REVIEW_SORTS, TIME_REVIEW_SORT_START);
      const way = sql.raw(sort.down ? "desc" : "asc");
      const order = {
        person: [sql`lower(${staff.name}) ${way}`, asc(staff.id), asc(timeEntries.startsAt)],
        day: [sql`${timeEntries.startsAt} ${way}`],
        length: [sql`(${timeEntries.endsAt} - ${timeEntries.startsAt}) ${way}`],
      }[sort.key];
      const items = await entries(tx, where, limit, offset, paged ? order : []);
      if (view === "waiting" && !paged) items.reverse();
      if (items.length) await tx.insert(auditEvents).values(audit(c, "view", "time_entry", null, null, { list: view, count: items.length }));
      const rows = await tx
        .selectDistinct({ id: staff.id, name: staff.name, bossId: boss.id, bossName: boss.name })
        .from(timeEntries)
        .innerJoin(staff, eq(staff.id, timeEntries.staffId))
        .leftJoin(boss, eq(boss.id, staff.supervisorId))
        .where(and(scope, view === "all" ? undefined : isNull(timeEntries.payPeriodId)))
        .orderBy(asc(staff.name));
      const people = rows.map((p) => ({ id: p.id, name: p.name, supervisor: p.bossId && p.bossName ? { id: p.bossId, name: p.bossName } : null }));
      // D-103: the pay period open now, else the latest one still open.
      const [period] = await tx.execute<{ starts_on: string; ends_on: string }>(sql`
        select p.starts_on::text, p.ends_on::text from app.pay_periods p where p.status = 'open'
        order by (current_date between p.starts_on and p.ends_on) desc, p.starts_on desc limit 1`);
      return { items, counts: { waiting: n!.waiting, sent_back: n!.sent_back, approved: n!.approved, all: n!.all }, total, page, people, period: period ? { startsOn: period.starts_on, endsOn: period.ends_on } : null };
    });
    return c.json(body);
  });

  /** One entry the reader may decide on, locked; null when it is not there or not theirs to decide. */
  async function decidable(c: Context<Env>, tx: Tx, id: string) {
    const [e] = await tx
      .select()
      .from(timeEntries)
      .where(and(eq(timeEntries.id, id), reviewScope(c.var.roles, c.var.userId)))
      .for("update");
    if (!e) return null;
    if (e.payPeriodId) throw new Invalid("This time was paid in an exported pay period and can't change");
    return e;
  }

  // TIME-03: approve. Approved time joins the next pay export (TIME-04).
  r.post("/time/:id/approve", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const out = await inTenant(c, async (tx) => {
      const e = await decidable(c, tx, id);
      if (!e) return null;
      if (e.status !== "submitted") throw new Invalid(e.status === "approved" ? "This time is already approved" : "This time was sent back. It comes back here when it is sent again");
      await tx.update(timeEntries).set({ status: "approved", decidedBy: c.var.userId, decidedAt: sql`now()`, decisionNote: null, updatedAt: sql`now()` }).where(eq(timeEntries.id, id));
      await tx.insert(auditEvents).values(audit(c, "update", "time_entry", id, null, { status: "approved" }));
      return (await entries(tx, eq(timeEntries.id, id)))[0]!;
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TIME-03: send back with the reason; the person hears it and fixes the entry.
  r.post("/time/:id/send-back", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const note = requiredText(asBody(await c.req.json().catch(() => null)).note, "Reason", 1, TIME_NOTE_MAX);
    const out = await inTenant(c, async (tx) => {
      const e = await decidable(c, tx, id);
      if (!e) return null;
      if (e.status === "sent_back") throw new Invalid("This time is already sent back");
      await tx.update(timeEntries).set({ status: "sent_back", decidedBy: c.var.userId, decidedAt: sql`now()`, decisionNote: note, updatedAt: sql`now()` }).where(eq(timeEntries.id, id));
      await tx.insert(notifications).values({ staffId: e.staffId, kind: "time_sent_back", entityId: id, dedupeKey: `time_sent_back:${id}:${Date.now()}` });
      await tx.insert(auditEvents).values(audit(c, "update", "time_entry", id, null, { status: "sent_back" }));
      return (await entries(tx, eq(timeEntries.id, id)))[0]!;
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TIME-01: the agency's kinds, switched off ones too.
  r.get("/settings/time-kinds", async (c) => c.json({ items: await inTenant(c, (tx) => allKinds(tx, false)) }));

  r.post("/settings/time-kinds", async (c) => {
    const input = parseKind(await c.req.json().catch(() => null), true);
    const made = await inTenant(c, async (tx) => {
      await ensureTimeKinds(tx);
      const [last] = await tx.select({ sort: sql<number>`coalesce(max(${timeKinds.sort}), 0)::int` }).from(timeKinds);
      const [row] = await tx
        .insert(timeKinds)
        .values({ name: input.name!, nameEs: input.nameEs ?? null, earningCode: input.earningCode!, active: input.active ?? true, sort: last!.sort + 1 })
        .returning();
      await tx.insert(auditEvents).values(audit(c, "create", "time_kind", row!.id, null, { earningCode: row!.earningCode }));
      return kindOut(row!);
    });
    return c.json(made, 201);
  });

  r.patch("/settings/time-kinds/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", KIND_NOT_FOUND);
    const input = parseKind(await c.req.json().catch(() => null), false);
    const out = await inTenant(c, async (tx) => {
      const [k] = await tx.select().from(timeKinds).where(eq(timeKinds.id, id)).for("update");
      if (!k) return null;
      // A kind of the agency's own keeps a name; a default one may go back to Tendline's words.
      if (input.name === null && !k.code) throw new Invalid("Enter the name");
      const [row] = await tx.update(timeKinds).set(input).where(eq(timeKinds.id, id)).returning();
      await tx.insert(auditEvents).values(audit(c, "update", "time_kind", id, null, { fields: Object.keys(input) }));
      return kindOut(row!);
    });
    return out ? c.json(out) : fail(c, 404, "NOT_FOUND", KIND_NOT_FOUND);
  });

  return r;
}

/** TIME-03: entries waiting for this reader, for the sidebar badge. */
export async function timeToApprove(tx: Tx, roles: readonly StaffRole[], me: string | null): Promise<number> {
  const [n] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(timeEntries)
    .where(and(reviewScope(roles, me), eq(timeEntries.status, "submitted")));
  return n!.n;
}

