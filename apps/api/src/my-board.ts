// GET /me/board (VISIT-01, D-173): the numbers on the consultant's Today, for
// the person's own work and individuals. Hours and units only: no rate and no
// amount is in the answer. The read is audited.
import { Hono, type Context } from "hono";
import { sql } from "drizzle-orm";
import { auditEvents, withTenant, type Db, type Tx } from "@tendline/db";
import { BOARD_GOAL_VISITS, boardRange, roleCan, type BoardAuthorization, type BoardWeekDay, type MyBoard } from "@tendline/contracts";
import { audit } from "./audit.ts";
import { authorizationsNow } from "./authorizations.ts";
import { busyOf, monthOf, shareOfMonth, trendOf } from "./board-parts.ts";
import { goalsForToday } from "./goals.ts";
import { agencyRules } from "./holidays.ts";
import { type Env, fail, zoneOf } from "./http.ts";
import { myClientIds } from "./my-clients.ts";
import { localToday } from "./reports.ts";
import { addDays, dayOf, dayStart, mondayOf, split, viewerNow } from "./time.ts";
import { authorizationOut, hoursBy } from "./today-board.ts";
import { hoursOfMonth } from "./usage.ts";

const ROWS = 3;
/** Service logs count over the last four weeks. */
const LOG_DAYS = 28;
const round1 = (n: number) => Math.round(n * 10) / 10;
/** 15-minute units as hours, so the fewest is the fewest in time too. */
const inHours = (a: BoardAuthorization) => (a.unit === "15min" ? a.left / 4 : a.left);

/** Monday to Sunday on the reader's clock: hours booked, and hours checked in and out. */
async function weekOf(tx: Tx, me: string, today: string): Promise<BoardWeekDay[]> {
  const monday = mondayOf(today);
  const rows = await tx.execute<{ day: string; booked: number; done: number }>(sql`
    select ${dayOf(sql`w.starts`)} as day, sum(extract(epoch from w.ends - w.starts) / 3600)::float as booked, coalesce(sum(extract(epoch from w.out_at - w.in_at) / 3600), 0)::float as done
    from (
      select scheduled_start as starts, scheduled_end as ends, check_in_at as in_at, check_out_at as out_at from app.visits where staff_id = ${me} and status not in ('cancelled', 'missed')
      union all
      select scheduled_start, scheduled_end, check_in_at, check_out_at from app.facility_sessions where staff_id = ${me} and status <> 'cancelled'
    ) w where w.starts >= ${dayStart(monday)} and w.starts < ${dayStart(monday, 7)} group by 1`);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const r = rows.find((x) => x.day === day);
    return { day, booked: round1(r?.booked ?? 0), done: round1(r?.done ?? 0) };
  });
}

async function logsOf(tx: Tx, me: string, today: string): Promise<MyBoard["logs"]> {
  const [r] = await tx.execute<{ to_finish: number; sent_back: number; with_office: number; approved: number }>(sql`
    select count(*) filter (where v.status = 'in_progress' and v.check_out_at is not null)::int as to_finish, count(*) filter (where v.status = 'sent_back')::int as sent_back,
      count(*) filter (where v.status = 'submitted')::int as with_office, count(*) filter (where v.status in ('approved', 'billed', 'locked'))::int as approved
    from app.visits v where v.staff_id = ${me}
      and (v.status in ('in_progress', 'sent_back', 'submitted') or coalesce(v.check_in_at, v.scheduled_start) >= ${dayStart(today, -LOG_DAYS)})`);
  return { toFinish: r!.to_finish, sentBack: r!.sent_back, withOffice: r!.with_office, approved: r!.approved };
}

export function myBoardRoutes(db: Db) {
  const r = new Hono<Env>();
  const inTenant = <T>(c: Context<Env>, fn: (tx: Tx) => Promise<T>) => withTenant(db, { tenantId: c.var.tenantId, userId: c.var.userId, roles: c.var.roles, zone: zoneOf(c) }, fn);

  // ?range=<BOARD_RANGES>
  r.get("/me/board", async (c) => {
    const me = c.var.userId;
    if (!me) return fail(c, 401, "AUTH_REQUIRED", "Sign in to see your numbers");
    const range = boardRange(c.req.query("range"));
    const body = await inTenant(c, async (tx): Promise<MyBoard> => {
      const today = await localToday(tx);
      const [clock] = await tx.execute<{ now: string }>(sql`select ${viewerNow} as now`);
      const now = split(clock!.now)!;
      const { ids } = await myClientIds(tx, me);
      const month = await monthOf(tx, today, [me]);
      const share = shareOfMonth(month);
      const hours = ids.length ? await hoursOfMonth(tx, today, ids) : [];
      const people = hoursBy(hours, share, (h) => ({ id: h.client.id, name: `${h.client.firstName} ${h.client.lastName}`, done: h.done, authorized: h.authorized }));
      const units = (await authorizationsNow(tx, ids)).map((a) => authorizationOut(a, today)).sort((a, b) => inHours(a) - inHours(b));
      const goals = roleCan(c.var.roles, "goals", "read") ? await goalsForToday(tx, ids, BOARD_GOAL_VISITS) : null;
      const names = new Map([...hours, ...units].map((x) => [x.client.id, x.client]));
      for (const g of goals ?? []) {
        if (names.has(g.clientId)) continue;
        const [k] = await tx.execute<{ first_name: string; last_name: string }>(sql`select first_name, last_name from app.clients where id = ${g.clientId}`);
        names.set(g.clientId, { id: g.clientId, firstName: k!.first_name, lastName: k!.last_name });
      }
      await tx.insert(auditEvents).values(audit(c, "view", "client", null, null, { list: "my_board", range, count: names.size }));
      return {
        today,
        now,
        trend: await trendOf(tx, today, range, [me], (await agencyRules(tx)).payMiles ? ["hours", "visits", "on_time", "miles"] : ["hours", "visits", "on_time"]),
        month,
        busy: await busyOf(tx, today, [me], "weeks"),
        people: people.sort((a, b) => a.done / a.byToday - b.done / b.byToday),
        week: await weekOf(tx, me, now.day),
        units: { total: units.length, items: units.slice(0, ROWS) },
        goals: goals && { total: goals.length, items: goals.slice(0, ROWS).map(({ id, name, method, target, values, clientId }) => ({ id, name, method, target, values, client: names.get(clientId)! })) },
        logs: await logsOf(tx, me, now.day),
      };
    });
    return c.json(body);
  });
  return r;
}
