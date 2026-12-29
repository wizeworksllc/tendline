// TIME-01, TIME-03, EXP-02, EXP-05 (D-103): the office's side of Time and
// mileage. Whoever approves time (Owner and Operations for everyone, a BCBA
// for their own team; never their own) sees the week of those people, one
// person's week, one entry with the rest of that person's day, and a month of
// their mileage and expenses. Several waiting entries approve at once. Big
// mileage changes are checked on the visit's review, not here.
import { Hono, type Context } from "hono";
import { and, asc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditEvents, staff, timeEntries, withTenant, type Db, type Tx } from "@tendline/db";
import {
  PERSON_TIME_DAYS,
  TIME_APPROVE_MAX,
  TIME_WEEKS_BACK,
  type PersonTime,
  type PersonTimeRow,
  type PersonTravel,
  type PersonWeek,
  type StaffRole,
  type TeamTravel,
  type TeamTravelRow,
  type TeamWeek,
  type TeamWeekRow,
  type TimeEntryView,
  type TimePerson,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, UUID, zoneOf } from "./http.ts";
import { travelOf } from "./my-work.ts";
import { asBody, Invalid } from "./parse.ts";
import { entries, reviewScope, weekOf } from "./time-entries.ts";
import { addDays, dayStart, mondayOf, viewerToday } from "./time.ts";

const NOT_FOUND = "No one with that ID whose time you approve";
const ENTRY_NOT_FOUND = "No time entry with that ID";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const boss = alias(staff, "boss");

/** The people whose time the reader approves, active, by name. `only`: one of them. */
async function peopleOf(c: Context<Env>, tx: Tx, only?: string): Promise<Array<TimePerson & { startSet: boolean }>> {
  const rows = await tx
    .select({ id: staff.id, name: staff.name, roles: staff.roles, startLat: staff.startLat, bossId: boss.id, bossName: boss.name })
    .from(staff)
    .leftJoin(boss, eq(boss.id, staff.supervisorId))
    .where(and(eq(staff.active, true), reviewScope(c.var.roles, c.var.userId, sql`${staff.id}`), only ? eq(staff.id, only) : undefined))
    .orderBy(asc(staff.name));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    roles: r.roles as StaffRole[],
    supervisor: r.bossId && r.bossName ? { id: r.bossId, name: r.bossName } : null,
    startSet: r.startLat !== null,
  }));
}

const today = async (tx: Tx) => (await tx.execute<{ d: string }>(sql`select ${viewerToday} as d`))[0]!.d;
const person = (p: TimePerson & { startSet: boolean }): TimePerson => ({ id: p.id, name: p.name, roles: p.roles, supervisor: p.supervisor });

export function teamTimeRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // TIME-01, TIME-03: everyone's week, Monday to Sunday, day by day. `team`: one supervisor's people.
  r.get("/time/team", async (c) => {
    const body = await inTenant(c, async (tx): Promise<TeamWeek> => {
      const now = await today(tx);
      const current = mondayOf(now);
      const first = addDays(current, -7 * TIME_WEEKS_BACK);
      const asked = c.req.query("week");
      const wanted = asked && DAY.test(asked) && !Number.isNaN(Date.parse(asked)) ? mondayOf(asked) : current;
      const monday = wanted > current ? current : wanted < first ? first : wanted;
      const from = dayStart(monday);
      const to = dayStart(monday, 7);
      const all = await peopleOf(c, tx);
      const ids = all.map((p) => p.id);
      const idList = `{${ids.join(",")}}`;
      if (!ids.length) return { monday, first, current, today: now, people: [], teams: [] };
      await tx.insert(auditEvents).values(audit(c, "view", "time_entry", null, null, { list: "team_week", count: ids.length }));
      // Visits and sessions from check-in to check-out (or to now while under way), and other work not sent back.
      const worked = await tx.execute<{ staff_id: string; day: string; k: "visit" | "other"; m: number }>(sql`
        select w.staff_id, w.day, w.k, sum(w.m)::int as m from (
          select v.staff_id, to_char(v.check_in_at at time zone app.viewer_zone(), 'YYYY-MM-DD') as day, 'visit' as k,
            greatest(0, round(extract(epoch from (least(coalesce(v.check_out_at, now()), ${to}) - v.check_in_at)) / 60))::int as m
          from app.visits v where v.staff_id = any(${idList}::uuid[]) and v.status not in ('cancelled', 'missed') and v.check_in_at >= ${from} and v.check_in_at < ${to}
          union all
          select s.staff_id, to_char(s.check_in_at at time zone app.viewer_zone(), 'YYYY-MM-DD'), 'visit',
            greatest(0, round(extract(epoch from (least(coalesce(s.check_out_at, now()), ${to}) - s.check_in_at)) / 60))::int
          from app.facility_sessions s where s.staff_id = any(${idList}::uuid[]) and s.status <> 'cancelled' and s.check_in_at >= ${from} and s.check_in_at < ${to}
          union all
          select t.staff_id, to_char(t.starts_at at time zone app.viewer_zone(), 'YYYY-MM-DD'), 'other',
            round(extract(epoch from (t.ends_at - t.starts_at)) / 60)::int
          from app.time_entries t where t.staff_id = any(${idList}::uuid[]) and t.status <> 'sent_back' and t.starts_at >= ${from} and t.starts_at < ${to}
        ) w group by 1, 2, 3`);
      const states = await tx.execute<{ staff_id: string; waiting: number; sent_back: number }>(sql`
        select t.staff_id, (count(*) filter (where t.status = 'submitted'))::int as waiting, (count(*) filter (where t.status = 'sent_back'))::int as sent_back
        from app.time_entries t where t.staff_id = any(${idList}::uuid[]) and t.starts_at >= ${from} and t.starts_at < ${to} group by 1`);
      // PTO: whole days of approved time off read "Off". The agency's calendar days (D-74).
      const off = await tx.execute<{ staff_id: string; first_day: string; last_day: string }>(sql`
        select o.staff_id, o.first_day::text, o.last_day::text from app.time_off o
        where o.staff_id = any(${idList}::uuid[]) and o.status = 'approved' and o.part_start is null and o.first_day <= ${addDays(monday, 6)}::date and o.last_day >= ${monday}::date`);
      const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
      const rows: TeamWeekRow[] = [];
      for (const p of all) {
        const mine = worked.filter((w) => w.staff_id === p.id);
        const st = states.find((s) => s.staff_id === p.id);
        const offs = off.filter((o) => o.staff_id === p.id);
        const row: TeamWeekRow = {
          ...person(p),
          days: days.map((d) => ({ minutes: mine.filter((w) => w.day === d).reduce((n, w) => n + w.m, 0), off: offs.some((o) => o.first_day <= d && o.last_day >= d) })),
          visitMinutes: mine.filter((w) => w.k === "visit").reduce((n, w) => n + w.m, 0),
          otherMinutes: mine.filter((w) => w.k === "other").reduce((n, w) => n + w.m, 0),
          waiting: st?.waiting ?? 0,
          sentBack: st?.sent_back ?? 0,
        };
        // Someone with nothing in the week stays off the list.
        if (row.visitMinutes || row.otherMinutes || row.waiting || row.sentBack || row.days.some((d) => d.off)) rows.push(row);
      }
      const teams = [...new Map(rows.filter((p) => p.supervisor).map((p) => [p.supervisor!.id, p.supervisor!])).values()].sort((a, b) => a.name.localeCompare(b.name));
      const team = c.req.query("team");
      const people = team && UUID.test(team) ? rows.filter((p) => p.supervisor?.id === team) : rows;
      return { monday, first, current, today: now, people, teams };
    });
    return c.json(body);
  });

  // TIME-01: one person's week, as they see it in the consultant app. Names clients, so it is audited.
  r.get("/time/people/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<PersonWeek | null> => {
      const [p] = await peopleOf(c, tx, id);
      if (!p) return null;
      const now = await today(tx);
      const week = await weekOf(tx, id, now, c.req.query("week"));
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "staff_week", staff: id, count: week.visits.length }));
      return { person: person(p), week, today: now };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // D-161: the Time tab of a person's record: each day's visits on one line, each entry of other work on its own. It
  // names the individual an entry was for, so it is audited.
  r.get("/time/people/:id/days", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<PersonTime | null> => {
      const [p] = await peopleOf(c, tx, id);
      if (!p) return null;
      const now = await today(tx);
      const from = dayStart(addDays(now, 1 - PERSON_TIME_DAYS));
      const days = await tx.execute<{ day: string; minutes: number; visits: number; sessions: number; todo: number; review: number }>(sql`
        select w.day, sum(w.m)::int as minutes, (count(*) filter (where w.k = 'visit'))::int as visits, (count(*) filter (where w.k = 'session'))::int as sessions,
          (count(*) filter (where w.k = 'visit' and w.status in ('scheduled', 'in_progress', 'sent_back')))::int as todo, (count(*) filter (where w.k = 'visit' and w.status = 'submitted'))::int as review
        from (
          select 'visit' as k, v.status, to_char(v.check_in_at at time zone app.viewer_zone(), 'YYYY-MM-DD') as day,
            greatest(0, round(extract(epoch from (coalesce(v.check_out_at, now()) - v.check_in_at)) / 60))::int as m
          from app.visits v where v.staff_id = ${id}::uuid and v.status not in ('cancelled', 'missed') and v.check_in_at >= ${from}
          union all
          select 'session', s.status, to_char(s.check_in_at at time zone app.viewer_zone(), 'YYYY-MM-DD'),
            greatest(0, round(extract(epoch from (coalesce(s.check_out_at, now()) - s.check_in_at)) / 60))::int
          from app.facility_sessions s where s.staff_id = ${id}::uuid and s.status <> 'cancelled' and s.check_in_at >= ${from}
        ) w group by w.day`);
      const others = await entries(tx, and(eq(timeEntries.staffId, id), sql`${timeEntries.startsAt} >= ${from}`));
      const items: PersonTimeRow[] = [
        ...days.map((d): PersonTimeRow => ({ kind: "visits", day: d.day, minutes: d.minutes, visits: d.visits, sessions: d.sessions, todo: d.todo, review: d.review })),
        ...others.map((e): PersonTimeRow => ({ kind: "entry", day: e.day, minutes: e.minutes, entry: e })),
      ].sort((a, b) => b.day.localeCompare(a.day) || a.kind.localeCompare(b.kind));
      await tx.insert(auditEvents).values(audit(c, "view", "time_entry", null, null, { list: "staff_time", staff: id, count: others.length }));
      return { today: now, items };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  // TIME-03: several waiting entries approved with one press. Those not the reader's to approve, or not waiting, are left.
  r.post("/time/approve", async (c) => {
    const raw = asBody(await c.req.json().catch(() => null)).ids;
    if (!Array.isArray(raw) || !raw.length || raw.length > TIME_APPROVE_MAX || !raw.every((x) => typeof x === "string" && UUID.test(x))) {
      throw new Invalid(`Choose 1 to ${TIME_APPROVE_MAX} entries to approve`);
    }
    const ids = [...new Set(raw as string[])];
    const approved = await inTenant(c, async (tx) => {
      const rows = await tx
        .select({ id: timeEntries.id })
        .from(timeEntries)
        .where(and(inArray(timeEntries.id, ids), reviewScope(c.var.roles, c.var.userId), eq(timeEntries.status, "submitted"), isNull(timeEntries.payPeriodId)))
        .for("update");
      if (!rows.length) throw new Invalid("None of these is waiting for you to approve. Someone may have decided them already");
      const got = rows.map((x) => x.id);
      await tx.update(timeEntries).set({ status: "approved", decidedBy: c.var.userId, decidedAt: sql`now()`, decisionNote: null, updatedAt: sql`now()` }).where(inArray(timeEntries.id, got));
      await tx.insert(auditEvents).values(got.map((id) => audit(c, "update", "time_entry", id, null, { status: "approved" })));
      return got.length;
    });
    return c.json({ approved, asked: ids.length });
  });

  // TIME-03: one entry, with the rest of that person's day, to check it fits.
  r.get("/time/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", ENTRY_NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<TimeEntryView | null> => {
      const [entry] = await entries(tx, and(eq(timeEntries.id, id), reviewScope(c.var.roles, c.var.userId)), 1);
      if (!entry) return null;
      const [p] = await peopleOf(c, tx, entry.staff.id);
      const week = await weekOf(tx, entry.staff.id, await today(tx), entry.day);
      const visits = week.visits.filter((v) => v.day === entry.day).reverse();
      const others = week.monday <= entry.day ? week.entries.filter((e) => e.day === entry.day).reverse() : [entry];
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "staff_day", staff: entry.staff.id, count: visits.length }));
      return { entry, supervisor: p?.supervisor ?? null, visits, entries: others };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", ENTRY_NOT_FOUND);
  });

  // EXP-02, EXP-05: a month of everyone's mileage and expenses, with changes still to check and who has no start place.
  r.get("/travel/team", async (c) => {
    const body = await inTenant(c, async (tx): Promise<TeamTravel> => {
      const now = await today(tx);
      const asked = c.req.query("month") ?? "";
      const month = MONTH.test(asked) && asked <= now.slice(0, 7) ? asked : now.slice(0, 7);
      const all = await peopleOf(c, tx);
      const ids = all.map((p) => p.id);
      const idList = `{${ids.join(",")}}`;
      const [rate] = await tx.execute<{ mills: number; since: string }>(sql`select mr.rate_mills as mills, mr.effective_from::text as since from app.mileage_rates mr where mr.effective_from <= ${now}::date order by mr.effective_from desc limit 1`);
      const rules = await agencyRules(tx);
      const empty = { month, today: now, people: [], totals: { trips: 0, miles: 0, mileageCents: 0, expensesCents: 0 }, rateMills: rate?.mills ?? null, rateSince: rate?.since ?? null, milesPaid: rules.payMiles };
      if (!ids.length) return empty;
      await tx.insert(auditEvents).values(audit(c, "view", "staff", null, null, { list: "team_travel", month, count: ids.length }));
      const from = `${month}-01`;
      const next = `${addDays(from, 32).slice(0, 7)}-01`;
      const within = (col: SQL) => sql`${col} >= ${dayStart(from)} and ${col} < ${dayStart(next)}`;
      const mills = (at: SQL) => sql`coalesce(t.rate_mills, (select mr.rate_mills from app.mileage_rates mr where mr.effective_from <= ${at}::date order by mr.effective_from desc limit 1), 0)`;
      const sums = await tx.execute<{ staff_id: string; trips: number; miles: string; cents: number; ex: number; to_check: number }>(sql`
        select x.staff_id, (count(*) filter (where x.miles > 0))::int as trips, coalesce(sum(x.miles), 0) as miles,
          coalesce(sum(round(x.miles * x.mills / 10)), 0)::int as cents, coalesce(sum(x.ex), 0)::int as ex, (count(*) filter (where x.to_check))::int as to_check
        from (
          select v.staff_id, coalesce(t.claimed_miles, 0) as miles, ${mills(sql`v.scheduled_start`)} as mills,
            (select coalesce(sum(e.amount_cents), 0) from app.visit_expenses e where e.visit_id = v.id) as ex,
            (v.flags @> '[{"code":"MILEAGE_EDITED"}]'::jsonb and v.status in ('in_progress', 'submitted')) as to_check
          from app.visits v left join app.trips t on t.visit_id = v.id
          where v.staff_id = any(${idList}::uuid[]) and v.status <> 'cancelled' and v.check_in_at is not null and ${within(sql`v.scheduled_start`)}
          union all
          select s.staff_id, coalesce(t.claimed_miles, 0), ${mills(sql`s.scheduled_start`)}, 0, false
          from app.facility_sessions s left join app.trips t on t.session_id = s.id
          where s.staff_id = any(${idList}::uuid[]) and s.status <> 'cancelled' and s.check_in_at is not null and ${within(sql`s.scheduled_start`)}
        ) x group by 1`);
      const people: TeamTravelRow[] = all.flatMap((p) => {
        const s = sums.find((x) => x.staff_id === p.id);
        // Someone with no miles and no expenses this month stays off the list.
        if (!s || (!Number(s.miles) && !s.ex)) return [];
        return [{ id: p.id, name: p.name, roles: p.roles, trips: s.trips, miles: Math.round(Number(s.miles) * 10) / 10, mileageCents: s.cents, expensesCents: s.ex, toCheck: s.to_check, noStart: rules.payMiles && rules.mileageStart === "home" && !p.startSet }];
      });
      return {
        ...empty,
        people,
        totals: {
          trips: people.reduce((n, p) => n + p.trips, 0),
          miles: Math.round(people.reduce((n, p) => n + p.miles, 0) * 10) / 10,
          mileageCents: people.reduce((n, p) => n + p.mileageCents, 0),
          expensesCents: people.reduce((n, p) => n + p.expensesCents, 0),
        },
      };
    });
    return c.json(body);
  });

  // EXP-05: one person's month, as they see it in the consultant app, with each changed trip.
  r.get("/travel/people/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) return fail(c, 404, "NOT_FOUND", NOT_FOUND);
    const body = await inTenant(c, async (tx): Promise<PersonTravel | null> => {
      const [p] = await peopleOf(c, tx, id);
      if (!p) return null;
      const now = await today(tx);
      const asked = c.req.query("month") ?? "";
      const month = MONTH.test(asked) && asked <= now.slice(0, 7) ? asked : now.slice(0, 7);
      const out = await travelOf(tx, id, month, now);
      const rules = await agencyRules(tx);
      await tx.insert(auditEvents).values(audit(c, "view", "visit", null, null, { list: "staff_travel", staff: id, count: out.items.length }));
      return { ...out, person: { ...person(p), noStart: rules.payMiles && rules.mileageStart === "home" && !p.startSet }, flagPercent: rules.mileageFlagPercent };
    });
    return body ? c.json(body) : fail(c, 404, "NOT_FOUND", NOT_FOUND);
  });

  return r;
}
