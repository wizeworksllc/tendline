// GET /today/board (DASH-01 to DASH-03, D-173): the numbers on the office's
// Today. A part the reader's roles do not open is null. An Owner, Operations
// and Billing see the agency; a supervisor sees themselves and their team.
// The individuals it names are the ones the reader's visits and authorizations
// already show, and the read is audited.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import {
  BOARD_ENDING_DAYS,
  BOARD_NOW_BARS,
  BOARD_NOW_MINUTES,
  BOARD_REFERRAL_DAYS,
  BOARD_WAIT_AGES,
  boardRange,
  REFERRAL_ACCEPTED,
  roleCan,
  seesWholeAgency,
  type BoardAuthorization,
  type BoardHours,
  type StaffRole,
  type TodayBoard,
} from "@tendline/contracts";
import { audit } from "./audit.ts";
import { authorizationsEnding } from "./authorizations.ts";
import { busyOf, byPeople, monthOf, shareOfMonth, trendOf, type People } from "./board-parts.ts";
import { type Env, zoneOf } from "./http.ts";
import { photosOf } from "./photos.ts";
import { HAPPENED, localToday } from "./reports.ts";
import { dayStart, local, minutesApart, split, viewerNow } from "./time.ts";
import { hoursOfMonth } from "./usage.ts";

/** Rows a card shows; its link opens the rest. */
const ROWS = 3;
const PEOPLE_ROWS = 4;
const round1 = (n: number) => Math.round(n * 10) / 10;
const DAY_MS = 86_400_000;
const daysTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** DASH-03: a supervisor's numbers are their own and their team's. */
async function whoseWork(tx: Tx, roles: readonly StaffRole[], me: string | null): Promise<People> {
  if (!me || seesWholeAgency(roles)) return null;
  const team = await tx.execute<{ id: string }>(sql`select id from app.staff where id = ${me} or supervisor_id = ${me}`);
  return team.map((x) => x.id);
}

export const authorizationOut = (a: Awaited<ReturnType<typeof authorizationsEnding>>[number], today: string): BoardAuthorization => ({
  id: a.id,
  client: { id: a.client.id, firstName: a.client.firstName, lastName: a.client.lastName },
  service: a.service.name,
  unit: a.service.unit,
  // D-178: what staff may use.
  authorized: a.unitsApproved,
  left: Math.max(0, a.unitsApproved - a.unitsUsed),
  unitsPeriod: a.unitsPeriod,
  endDate: a.endDate,
  daysLeft: daysTo(today, a.endDate),
});

/** The month's hours added up under one key each, with what must be done by today. */
export function hoursBy<T>(rows: readonly T[], share: number, of: (row: T) => { id: string; name: string; done: number; authorized: number }): BoardHours[] {
  const out = new Map<string, BoardHours>();
  for (const r of rows.map(of)) {
    const had = out.get(r.id) ?? { id: r.id, name: r.name, done: 0, authorized: 0, byToday: 0 };
    out.set(r.id, { ...had, done: had.done + r.done, authorized: had.authorized + r.authorized });
  }
  return [...out.values()].map((x) => ({ ...x, done: round1(x.done), authorized: round1(x.authorized), byToday: round1(x.authorized * share) })).filter((x) => x.authorized > 0);
}

/** VISIT-01: how many visits were under way in each quarter hour, the last one ending now. `since` and `until` are the minutes since check-in and check-out. */
export function nowBars(rows: readonly { since: number | null; until: number | null }[]): number[] {
  return Array.from({ length: BOARD_NOW_BARS }, (_, i) => {
    const ends = (BOARD_NOW_BARS - 1 - i) * BOARD_NOW_MINUTES;
    // A visit checked into this minute is 0 minutes in, and counts.
    return rows.filter((r) => r.since !== null && r.since >= ends && (r.until ?? -1) < ends + BOARD_NOW_MINUTES).length;
  });
}

/** VISIT-01: the visits under way, the one that ends first on top, and how many there were in the last hours. */
async function rightNow(tx: Tx, day: string): Promise<TodayBoard["rightNow"]> {
  const rows = await tx.execute<{ id: string; first_name: string; last_name: string; staff: string; since: number | null; until: number | null; booked: number; left: number; open: boolean }>(sql`
    select v.id, k.first_name, k.last_name, p.name as staff, (v.status = 'in_progress' and v.check_out_at is null) as open,
      ${minutesApart(sql`v.check_in_at`, sql`now()`)} as since, ${minutesApart(sql`v.check_out_at`, sql`now()`)} as until,
      ${minutesApart(sql`v.scheduled_start`, sql`v.scheduled_end`)} as booked, ${minutesApart(sql`now()`, sql`v.scheduled_end`)} as left
    from app.visits v join app.clients k on k.id = v.client_id join app.staff p on p.id = v.staff_id
    where v.status not in ('cancelled', 'missed') and v.scheduled_start >= ${dayStart(day)} and v.scheduled_start < ${dayStart(day, 1)}
    order by v.scheduled_end`);
  const under = rows.filter((r) => r.open);
  return {
    underWay: under.length,
    ofToday: rows.length,
    bars: nowBars(rows),
    visits: under.slice(0, ROWS).map((r) => ({ id: r.id, client: { firstName: r.first_name, lastName: r.last_name }, staff: r.staff, minutes: Math.max(0, r.since ?? 0), booked: r.booked, left: r.left })),
  };
}

/** APPR-01, APPR-02: logs that wait for this reader, by whole days since they were sent. Nobody reviews their own. */
async function waitingByAge(tx: Tx, me: string | null): Promise<number[]> {
  const rows = await tx.execute<{ age: number; n: number }>(sql`
    select least(${BOARD_WAIT_AGES - 1}::int, greatest(0, app.viewer_today() - (coalesce(v.submitted_at, v.updated_at) at time zone app.viewer_zone())::date))::int as age, count(*)::int as n
    from app.visits v where v.status = 'submitted' and ${me ? sql`v.staff_id <> ${me}` : sql`true`} group by 1`);
  return Array.from({ length: BOARD_WAIT_AGES }, (_, i) => rows.find((r) => r.age === i)?.n ?? 0);
}

async function busiest(tx: Tx, day: string, people: People): Promise<NonNullable<TodayBoard["people"]>> {
  const rows = await tx.execute<{ id: string; name: string; hours: number }>(sql`
    select p.id, p.name, sum(extract(epoch from b.ends - b.starts) / 3600)::float as hours
    from (
      select staff_id, scheduled_start as starts, scheduled_end as ends from app.visits where status not in ('cancelled', 'missed')
      union all
      select staff_id, scheduled_start, scheduled_end from app.facility_sessions where status <> 'cancelled'
    ) b join app.staff p on p.id = b.staff_id
    where b.starts >= ${dayStart(day)} and b.starts < ${dayStart(day, 1)} and ${byPeople(sql`b.staff_id`, people)}
    group by 1, 2 order by 3 desc, 2 limit ${PEOPLE_ROWS}`);
  const photos = await photosOf(tx, "staffId", rows.map((r) => r.id));
  return rows.map((r) => ({ id: r.id, name: r.name, photoId: photos.get(r.id) ?? null, hours: round1(r.hours) }));
}

/** REF-04: how far the referrals of the last weeks have come. Started: the individual has had a visit. */
async function newReferrals(tx: Tx): Promise<TodayBoard["referrals"]> {
  const happened = sql`${sql.param(`{${HAPPENED.join(",")}}`)}::text[]`;
  const [r] = await tx.execute<{ received: number; answered: number; accepted: number; started: number }>(sql`
    select count(*)::int as received, count(r.responded_at)::int as answered,
      count(*) filter (where r.status = any (${sql.param(`{${REFERRAL_ACCEPTED.join(",")}}`)}::text[]))::int as accepted,
      count(*) filter (where exists (select 1 from app.visits v where v.client_id = r.client_id and v.status = any (${happened})))::int as started
    from app.referrals r where r.received_at >= now() - ${BOARD_REFERRAL_DAYS}::int * interval '1 day'`);
  const [due] = await tx.execute<{ n: number; next: string | null }>(sql`
    select count(*)::int as n, ${local(sql`min(r.respond_by)`)} as next from app.referrals r where r.status = 'new' and r.responded_at is null`);
  return { ...r!, toAnswer: due!.n, nextDue: split(due!.next) };
}

export function todayBoardRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?range=<BOARD_RANGES>
  r.get("/today/board", async (c) => {
    const range = boardRange(c.req.query("range"));
    const roles = c.var.roles;
    const me = c.var.userId;
    const body = await inTenant(c, async (tx): Promise<TodayBoard> => {
      const today = await localToday(tx);
      const [clock] = await tx.execute<{ now: string }>(sql`select ${viewerNow} as now`);
      const now = split(clock!.now)!;
      const people = await whoseWork(tx, roles, me);
      const money = roleCan(roles, "billing_worksheets", "read");
      const month = await monthOf(tx, today, people);
      const schedule = roleCan(roles, "schedule", "read");
      const ending = roleCan(roles, "authorizations", "read") ? await authorizationsEnding(tx, BOARD_ENDING_DAYS) : null;
      const body: TodayBoard = {
        today,
        now,
        trend: await trendOf(tx, today, range, people, ["hours", "visits", "on_time", ...(money ? (["billed"] as const) : [])]),
        rightNow: schedule ? await rightNow(tx, now.day) : null,
        month,
        busy: await busyOf(tx, today, people, "at_once"),
        centers: hoursBy(await hoursOfMonth(tx, today, null), shareOfMonth(month), (h) => ({ ...h.center, done: h.done, authorized: h.authorized })).sort((a, b) => b.authorized - a.authorized),
        waiting: roleCan(roles, "approve_visits", "approve") ? await waitingByAge(tx, me) : null,
        ending: ending && { total: ending.length, items: ending.slice(0, ROWS).map((a) => authorizationOut(a, today)) },
        people: schedule ? await busiest(tx, now.day, people) : null,
        // The list opens for those who work referrals.
        referrals: roleCan(roles, "referrals", "write") ? await newReferrals(tx) : null,
      };
      await tx.insert(auditEvents).values(audit(c, "view", "report", null, null, { report: "today", range, visits: body.rightNow?.visits.length ?? 0, authorizations: body.ending?.items.length ?? 0 }));
      return body;
    });
    return c.json(body);
  });
  return r;
}
