import { describe, expect, it } from "vitest";
import { staffFormat, staffWords, terms } from "@tendline/i18n";
import { REPORTS, type ReportTrends, type TrendPair } from "@tendline/contracts";
import { buildCards } from "../app/reports/home/cards";

const pair = (now: number[], before: number[] = now.map(() => 0)): TrendPair => ({ now, before });
const zero = () => pair([0, 0, 0]);
const span = (months: string[], from: string, to: string) => ({ months, from, to });

/** Three months to December 18, with the three before; made-up numbers. */
const trends = (over: Partial<ReportTrends> = {}): ReportTrends => ({
  today: "2026-12-18",
  range: 3,
  now: span(["2026-10", "2026-11", "2026-12"], "2026-10-01", "2026-12-18"),
  before: span(["2026-07", "2026-08", "2026-09"], "2026-07-01", "2026-09-18"),
  look: [],
  hours: [
    { region: "CV North", hours: pair([90, 100, 60], [80, 80, 50]), target: pair([100, 100, 60], [100, 100, 60]) },
    { region: "none", hours: pair([10, 0, 0]), target: pair([0, 0, 0]) },
  ],
  verification: [{ region: "CV North", visits: pair([10, 10, 5], [10, 10, 5]), verified: pair([8, 9, 4], [5, 5, 2]) }],
  referrals: { received: pair([4, 6, 2], [3, 3, 2]), answered: pair([4, 6, 1], [2, 0, 0]), answerMinutes: pair([240, 360, 30], [600, 0, 0]) },
  authorizations: { weeks: ["2026-12-18", "2026-12-25"], asked: [1, 0], notAsked: [2, 1], days: 30, endingSoon: 4, notAskedSoon: 3 },
  crisis: { calls: pair([5, 4, 2], [6, 6, 3]) },
  billing: {
    now: span(["2026-09", "2026-10", "2026-11"], "2026-09-01", "2026-11-30"),
    before: span(["2026-06", "2026-07", "2026-08"], "2026-06-01", "2026-08-31"),
    paidCents: pair([10000, 10000, 0], [9000, 9000, 9000]),
    awaitingCents: pair([0, 0, 5000]),
    shortCents: pair([0, 500, 0]),
  },
  training: { assigned: pair([10, 10, 10], [10, 10, 10]), done: pair([5, 6, 8], [2, 3, 4]), expired: 2, expiring: 5 },
  deadlines: null,
  incidents: null,
  supervision: null,
  ...over,
});

const words = { t: staffWords("en"), terms: terms("en"), f: staffFormat("en"), lang: "en" as const };

describe("Reports home cards (DASH-01, D-106)", () => {
  it("DASH-01 sums each card's months and sets them against the months before, in the right direction", () => {
    const cards = buildCards(trends(), true, words, REPORTS);
    const by = Object.fromEntries(cards.map((c) => [c.id, c]));
    expect(cards.map((c) => c.id)).toEqual(["hours", "verification", "referrals", "authorizations", "crisis", "billing", "training"]);
    // 260 h against 260 h of target: 100%, from 210 of 260 before, about 81%.
    expect(by.hours!.big).toBe("260 h");
    expect(by.hours!.sub).toMatch(/^100% of target/);
    expect(by.hours!.delta).toEqual({ text: "+19 points", tone: "good", dir: "up" });
    // A region with no target draws no line, so it is a gap, never 0%.
    expect(by.hours!.chart.series[1]!.values).toEqual([null, null, null]);
    expect(by.hours!.chart.series[1]!.name).toBe("No region");
    expect(by.verification!.big).toBe("84%");
    expect(by.verification!.delta!.tone).toBe("good");
    // More referrals is neither good nor bad.
    expect(by.referrals!.delta).toEqual({ text: "+50%", tone: "flat", dir: "up" });
    expect(by.referrals!.sub).toBe("new referrals · average answer 57 min");
    expect(by.referrals!.notes[0]).toBe("Average answer: −4 h 3 min on the 3 months before.");
    expect(by.crisis!.chart.series.map((s) => !!s.ghost)).toEqual([false, true]);
    expect(by.billing!.big).toBe("$50.00");
    expect(by.billing!.sub).toBe("waiting to be paid · $255.00 billed in 3 months · $5.00 paid short");
    expect(by.training!.big).toBe("80%");
    expect(by.training!.links.map((l) => l.report)).toEqual(["training", "credentials"]);
    expect(by.authorizations!.links[0]!.href).toBe("/reports/authorizations?days=30");
  });

  it("DASH-01 with compare off shows no change and no faint line for the months before", () => {
    const cards = buildCards(trends(), false, words, REPORTS);
    expect(cards.every((c) => c.delta === null)).toBe(true);
    expect(cards.flatMap((c) => c.chart.series).some((s) => s.ghost)).toBe(false);
  });

  it("RPT-04 QA-04 SUP-03 shows a card only to a reader who may open its report, and links only to reports they may open", () => {
    const all = trends({
      deadlines: { onTime: pair([3, 4, 1]), late: pair([1, 0, 0]) },
      incidents: [{ kind: null, count: pair([1, 2, 0]) }],
      supervision: { people: pair([10, 10, 8]), met: pair([8, 9, 6]) },
    });
    expect(buildCards(all, true, words, REPORTS).map((c) => c.id)).toEqual(expect.arrayContaining(["deadlines", "incidents", "supervision"]));
    const some = buildCards(trends(), true, words, ["hours", "billing"]);
    expect(some.find((c) => c.id === "training")!.links).toEqual([]);
    expect(some.find((c) => c.id === "billing")!.links.map((l) => l.href)).toEqual(["/reports/billing"]);
  });

  it("DASH-01 says when a card has nothing to draw", () => {
    const quiet = trends({ crisis: { calls: zero() } });
    expect(buildCards(quiet, true, words, REPORTS).find((c) => c.id === "crisis")!.empty).toBe(true);
  });
});
