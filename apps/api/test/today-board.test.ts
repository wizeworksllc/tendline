// DASH-01, VISIT-01 (D-173): the numbers on Today, in the office app and the consultant app. Synthetic data only.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { importTenants, resolveTenant, withTenant } from "@tendline/db";
import { createTestDatabase, type TestDatabase } from "@tendline/db/testing";
import { seedDev } from "@tendline/db/dev-seed";
import { BOARD_NOW_MINUTES, BOARD_REFERRAL_DAYS, type HoursReport, type MyBoard, type StaffRole, type TodayBoard, type UsageMonth } from "@tendline/contracts";
import { createApp } from "../src/app.ts";
import { boardDays } from "../src/board-parts.ts";
import { nowBars } from "../src/today-board.ts";

let t: TestDatabase;
const host = "app.tk.localhost";
const app = () => createApp({ db: t.app.db, trustForwardedHost: false, devNoAuth: true });
const call = (path: string, me: string) => app().request(`http://x/api/v1${path}`, { headers: { host, "x-tendline-dev-staff": me } });
const get = async <T>(path: string, me: string) => {
  const res = await call(path, me);
  expect(res.status).toBe(200);
  return (await res.json()) as T;
};

let tenantId: string;
const person: Partial<Record<StaffRole, string>> = {};
const rows = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => withTenant(t.app.db, { tenantId, roles: ["owner"], userId: person.owner ?? null }, (tx) => tx.execute<T>(q));

beforeAll(async () => {
  t = await createTestDatabase();
  await importTenants({ ownerUrl: t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"), tenantsDir: fileURLToPath(new URL("../../../tenants/", import.meta.url)), withLocalDomains: true });
  tenantId = (await resolveTenant(t.app.db, host))!.tenantId;
  await seedDev(t.appUrl.replace("tendline_app:tendline_app", "tendline_owner:tendline_owner"), t.appUrl, { tk: 24 });
  for (const role of ["owner", "operations", "billing", "bcba"] as const) {
    person[role] = (await rows<{ id: string }>(sql`select id from app.staff where active and ${role} = any (roles) order by name limit 1`))[0]!.id;
  }
  // The consultant with the most visits, so every part has something in it.
  person.consultant = (await rows<{ id: string }>(sql`select p.id from app.staff p join app.visits v on v.staff_id = p.id where p.active and p.roles = '{consultant}' group by p.id order by count(*) desc limit 1`))[0]!.id;
}, 180_000);
afterAll(async () => {
  await t?.drop();
});

const last = (xs: readonly number[]) => xs.at(-1)!;

describe("Today's numbers for the office (DASH-01, D-173)", () => {
  it("DASH-01 sets whole days up to yesterday against the same number of days just before", () => {
    const d = boardDays("2026-12-29", 28);
    expect([d.days[0], d.days.at(-1), d.days.length]).toEqual(["2026-12-01", "2026-12-28", 28]);
    expect([d.daysBefore[0], d.daysBefore.at(-1)]).toEqual(["2026-11-03", "2026-11-30"]);
    const year = boardDays("2026-12-29", 364);
    expect([year.days.length, year.step, year.days.at(-1)]).toEqual([52, 7, "2026-12-22"]);
  });

  it("DASH-01 DASH-04 the month's hours agree with the Hours report, and the chart's points add up to its total", async () => {
    const [b, hours] = await Promise.all([get<TodayBoard>("/today/board", person.owner!), get<HoursReport>("/reports/hours", person.owner!)]);
    expect(b.trend.range).toBe(28);
    expect(b.trend.series.map((s) => s.metric)).toEqual(["hours", "visits", "on_time", "billed"]);
    const visits = b.trend.series[1]!;
    expect(visits.total).toBe(visits.now.reduce<number>((a, n) => a + n!, 0));
    expect(visits.total).toBeGreaterThan(0);
    expect(last(b.month.done)).toBeCloseTo(hours.rows.reduce((a, r) => a + r.hours, 0), 0);
    expect(b.month.days).toHaveLength(b.month.needed!.length);
    expect(b.month.booked[0]).toBeGreaterThanOrEqual(last(b.month.done));
  });

  it("VISIT-01 the last bar counts a visit from the moment of its check-in, and one that just ended", () => {
    const lastTwo = (since: number, until: number | null) => nowBars([{ since, until }]).slice(-2);
    expect(lastTwo(0, null)).toEqual([0, 1]);
    expect(lastTwo(40, null)).toEqual([1, 1]);
    expect(lastTwo(40, 5)).toEqual([1, 1]);
    expect(lastTwo(40, BOARD_NOW_MINUTES)).toEqual([1, 0]);
    expect(nowBars([{ since: null, until: null }])).toEqual(nowBars([]));
  });

  it("VISIT-01 APPR-01 DASH-02 each card counts what its page counts", async () => {
    // The seed has a referral about 28 days old, so the count can drop by one between the board's now() and ours:
    // the board's count must lie between the counts at the times before and after it was asked for.
    const [before] = await rows<{ at: string }>(sql`select now()::text as at`);
    const b = await get<TodayBoard>("/today/board?range=7", person.owner!);
    expect(b.trend.days).toHaveLength(7);
    const [n] = await rows<{ waiting: number; under: number; referrals: number; referralsBefore: number; justEnded: number }>(sql`select
      (select count(*)::int from app.visits where status = 'submitted' and staff_id <> ${person.owner!}) as waiting,
      (select count(*)::int from app.visits where status = 'in_progress' and check_out_at is null and scheduled_start::date = current_date) as under,
      (select count(*)::int from app.visits where status not in ('cancelled', 'missed') and scheduled_start::date = current_date and check_in_at < now()
        and check_out_at <= now() and check_out_at > ${before!.at}::timestamptz - ${BOARD_NOW_MINUTES}::int * interval '1 minute') as "justEnded",
      (select count(*)::int from app.referrals where received_at >= now() - ${BOARD_REFERRAL_DAYS}::int * interval '1 day') as referrals,
      (select count(*)::int from app.referrals where received_at >= ${before!.at}::timestamptz - ${BOARD_REFERRAL_DAYS}::int * interval '1 day') as "referralsBefore"`);
    expect(b.waiting!.reduce((a, x) => a + x, 0)).toBe(n!.waiting);
    expect(b.rightNow!.underWay).toBe(n!.under);
    // The last bar is the last quarter hour: the visits under way now, and those that ended in it.
    expect(last(b.rightNow!.bars)).toBeGreaterThanOrEqual(n!.under);
    expect(last(b.rightNow!.bars)).toBeLessThanOrEqual(n!.under + n!.justEnded);
    expect(b.referrals!.received).toBeGreaterThanOrEqual(n!.referrals);
    expect(b.referrals!.received).toBeLessThanOrEqual(n!.referralsBefore);
    expect(b.referrals!.answered).toBeLessThanOrEqual(b.referrals!.received);
    expect(b.centers.length).toBeGreaterThan(0);
  });

  it("DASH-01 VISIT-09 a log sent in time counts as on time, and one sent late does not", async () => {
    const before = (await get<TodayBoard>("/today/board?range=7", person.owner!)).trend.series[2]!;
    // Every log of the last week sent an hour after check-out, then every one three days after.
    const send = (after: string) => rows(sql`update app.visits set submitted_at = check_out_at + ${after}::interval where submitted_at is not null and check_out_at >= current_date - 7`);
    const kept = await rows<{ id: string; at: string | null }>(sql`select id, submitted_at::text as at from app.visits where submitted_at is not null and check_out_at >= current_date - 7`);
    await send("3 days");
    const late = (await get<TodayBoard>("/today/board?range=7", person.owner!)).trend.series[2]!;
    await send("1 hour");
    const good = (await get<TodayBoard>("/today/board?range=7", person.owner!)).trend.series[2]!;
    for (const k of kept) await rows(sql`update app.visits set submitted_at = ${k.at}::timestamptz where id = ${k.id}`);
    expect(before.total).not.toBeNull();
    expect(good.total!).toBeGreaterThan(late.total!);
  });

  it("DASH-02 DASH-03 PLAT-01 a part the reader's roles do not open is null, and consultants get no board", async () => {
    const billing = await get<TodayBoard>("/today/board", person.billing!);
    expect([billing.rightNow, billing.waiting, billing.people, billing.referrals]).toEqual([null, null, null, null]);
    expect(billing.trend.series.map((s) => s.metric)).toContain("billed");
    const bcba = await get<TodayBoard>("/today/board", person.bcba!);
    expect(bcba.trend.series.map((s) => s.metric)).toEqual(["hours", "visits", "on_time"]);
    expect(bcba.rightNow).not.toBeNull();
    expect((await call("/today/board", person.consultant!)).status).toBe(403);
  });

  it("DASH-01 PLAT-03 the read is audited with the range, never a name", async () => {
    await get<TodayBoard>("/today/board?range=364", person.owner!);
    const audited = await rows<{ detail: Record<string, unknown> }>(sql`select detail from app.audit_events where entity = 'report' and detail->>'report' = 'today'`);
    expect(audited.map((a) => a.detail.range)).toContain(364);
  });
});

describe("Today's numbers for the consultant (VISIT-01, D-173)", () => {
  it("VISIT-01 shows the person's own work and no money", async () => {
    const res = await call("/me/board", person.consultant!);
    const text = await res.text();
    const b = JSON.parse(text) as MyBoard;
    expect(b.trend.series.map((s) => s.metric)).toEqual(["hours", "visits", "on_time", "miles"]);
    expect(text).not.toMatch(/cents|rate_|billed|amount/i);
    const [n] = await rows<{ visits: number }>(sql`select count(*)::int as visits from app.visits where staff_id = ${person.consultant!} and status in ('approved', 'submitted', 'sent_back', 'billed', 'locked')
      and coalesce(check_in_at, scheduled_start)::date between current_date - 28 and current_date - 1`);
    expect(b.trend.series[1]!.total).toBe(n!.visits);
    expect(b.week).toHaveLength(7);
    for (const row of b.busy.grid) for (const weeks of row) expect(weeks).toBeLessThanOrEqual(b.busy.weeks);
  });

  it("VISIT-31 the hours by person agree with the usage page, and only the person's own individuals show", async () => {
    const [b, usage] = await Promise.all([get<MyBoard>("/me/board", person.consultant!), get<UsageMonth>("/me/usage", person.consultant!)]);
    const mine = new Set(usage.rows.map((r) => r.client.id));
    expect(b.people.length).toBeGreaterThan(0);
    for (const p of b.people) {
      expect(mine.has(p.id)).toBe(true);
      const units = usage.rows.filter((r) => r.client.id === p.id && ["hour", "15min"].includes(r.service.unit)).reduce((a, r) => a + r.numbers.completed / (r.service.unit === "15min" ? 4 : 1), 0);
      expect(p.done).toBeCloseTo(units, 0);
    }
    const left = b.units.items.map((u) => (u.unit === "15min" ? u.left / 4 : u.left));
    expect(left).toEqual([...left].sort((x, y) => x - y));
  });

  it("GOAL-04 PLAT-03 goals carry their last ten values at most, and the read is audited", async () => {
    const b = await get<MyBoard>("/me/board", person.consultant!);
    for (const g of b.goals!.items) expect(g.values.length).toBeGreaterThan(1);
    for (const g of b.goals!.items) expect(g.values.length).toBeLessThanOrEqual(10);
    const audited = await rows<{ n: number }>(sql`select count(*)::int as n from app.audit_events where entity = 'client' and detail->>'list' = 'my_board'`);
    expect(audited[0]!.n).toBeGreaterThan(0);
  });
});
