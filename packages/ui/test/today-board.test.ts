// DASH-01, VISIT-01 (D-173): what Today's charts draw. Synthetic numbers only.
import { describe, expect, it } from "vitest";
import type { BoardSeries, BoardTrend } from "@tendline/contracts";
import { fieldFormat, todayBoardWords } from "@tendline/i18n";
import { heatOf } from "../src/components/today-board/board-parts";
import { heroData, roundStep } from "../src/components/today-board/hero-data";

const f = fieldFormat("en");
const w = todayBoardWords("en");
const series = (metric: BoardSeries["metric"], x: Partial<BoardSeries>): BoardSeries => ({ metric, now: [1, 2, 3], before: [0, 1, 2], total: 6, totalBefore: 3, ...x });
const days = (from: number) => Array.from({ length: 7 }, (_, i) => `2026-12-${from + i}`);
const trend = (all: BoardSeries[], range: BoardTrend["range"] = 7): BoardTrend => ({ range, days: days(22), daysBefore: days(15), series: all });
const links = { hours: { href: "/h" }, visits: { href: "/v" }, on_time: { href: "/o" }, billed: { href: "/b" }, miles: { href: "/m" } };

describe("DASH-01 the large chart on Today (D-173)", () => {
  it("DASH-01 the axis goes up in round steps that hold the largest value", () => {
    expect([roundStep(75), roundStep(9), roundStep(0), roundStep(3, 4, true)]).toEqual([20, 2.5, 1, 1]);
    for (const max of [0.3, 7, 38.4, 1242, 57720]) expect(roundStep(max) * 4).toBeGreaterThanOrEqual(max);
  });

  it("DASH-01 says each number, its change and each day in words, and draws inside the plot", () => {
    const d = heroData(trend([series("hours", { total: 1242.4, totalBefore: 1150 }), series("on_time", { now: [90, null, 96], total: 96, totalBefore: 93 }), series("billed", { now: [100, 200, 57720], total: 57720, totalBefore: 60000 }), series("miles", { total: 486, totalBefore: 0 })]), w, f, links);
    expect(d.tabs.map((t) => t.total)).toEqual(["1,242", "96%", "$57,720", "486"]);
    expect(d.tabs.map((t) => t.change)).toEqual(["Up 8%", "Up 3 points", "Down 4%", "None before"]);
    expect(d.tabs[1]!.nowText).toEqual(["90%", "None", "96%"]);
    expect(d.tabs[1]!.ticks).toEqual(["0%", "25%", "50%", "75%", "100%"]);
    for (const t of d.tabs) for (const v of [...t.now, ...t.before]) if (v !== null) expect(v >= 0 && v <= 1).toBe(true);
  });

  it("DASH-01 leaves out a number the reader has no page for, and a year reads in weeks", () => {
    const d = heroData(trend([series("hours", {}), series("billed", {})], 364), w, f, { hours: { href: "/h" } });
    expect(d.tabs.map((t) => t.key)).toEqual(["hours"]);
    expect(d.days[0]).toBe("Week of Dec 22");
  });
});

describe("DASH-01 when visits happen (D-173)", () => {
  const grid = () => Array.from({ length: 7 }, () => Array<number>(24).fill(0));

  it("DASH-01 shows 7 AM to 6 PM, wider when work is outside it, and names the busiest hour", () => {
    const g = grid();
    g[1]![10] = 8;
    g[4]![14] = 0.3;
    const h = heatOf({ weeks: 4, grid: g });
    expect([h.from, h.to, h.most, h.busiest]).toEqual([7, 18, 8, { day: 1, hour: 10 }]);
    expect([h.rows[1]![3], h.rows[4]![7], h.rows[0]![0]]).toEqual([5, 1, 0]);
    g[2]![21] = 1;
    expect(heatOf({ weeks: 4, grid: g }).to).toBe(21);
  });

  it("DASH-01 has no busiest hour when nothing happened", () => {
    expect(heatOf({ weeks: 4, grid: grid() }).busiest).toBeNull();
  });
});
