import { describe, expect, it } from "vitest";
import type { UsageLine } from "@tendline/contracts";
import { authorizedInMonth, monthsCovered, usageResult, usageTotals } from "../src/index.ts";

describe("VISIT-31 D-177 the month's target, units written for each month", () => {
  const year = { startDate: "2026-07-01", endDate: "2027-06-30", unitsAuthorized: 40, unitsPeriod: "month" as const };

  it("gives every month all of the units", () => {
    expect(authorizedInMonth(year, "2026-07")).toBe(40);
    expect(authorizedInMonth(year, "2027-02")).toBe(40);
    expect(authorizedInMonth(year, "2027-06")).toBe(40);
  });

  it("gives a month the dates cover only in part all of the units too", () => {
    const part = { startDate: "2026-12-15", endDate: "2027-03-14", unitsAuthorized: 30, unitsPeriod: "month" as const };
    expect(authorizedInMonth(part, "2026-12")).toBe(30);
    expect(authorizedInMonth(part, "2027-03")).toBe(30);
  });

  it("gives nothing before the first month or after the last one", () => {
    expect(authorizedInMonth(year, "2026-06")).toBe(0);
    expect(authorizedInMonth(year, "2027-07")).toBe(0);
  });
});

describe("VISIT-31 D-153 the month's target, units written for all the dates", () => {
  const year = { startDate: "2026-07-01", endDate: "2027-06-30", unitsAuthorized: 480, unitsPeriod: "total" as const };

  it("divides the authorized units by the months from the start date to the end date", () => {
    expect(monthsCovered(year)).toBe(12);
    expect(authorizedInMonth(year, "2026-07")).toBe(40);
    expect(authorizedInMonth(year, "2027-02")).toBe(40);
    expect(authorizedInMonth(year, "2027-06")).toBe(40);
  });

  it("gives nothing before the first month or after the last one", () => {
    expect(authorizedInMonth(year, "2026-06")).toBe(0);
    expect(authorizedInMonth(year, "2027-07")).toBe(0);
  });

  it("gives a part of a month its share by days, and the months add up to the total", () => {
    const part = { startDate: "2026-12-15", endDate: "2027-03-14", unitsAuthorized: 90, unitsPeriod: "total" as const };
    expect(authorizedInMonth(part, "2026-12")).toBeCloseTo(16.45, 2);
    expect(authorizedInMonth(part, "2027-01")).toBe(30);
    expect(["2026-12", "2027-01", "2027-02", "2027-03"].reduce((n, m) => n + authorizedInMonth(part, m), 0)).toBeCloseTo(90, 1);
  });

  it("is all of the units when the dates are inside one month", () => {
    expect(authorizedInMonth({ startDate: "2026-12-05", endDate: "2026-12-20", unitsAuthorized: 12, unitsPeriod: "total" }, "2026-12")).toBe(12);
  });
});

describe("VISIT-31 D-153 short and over", () => {
  it("is short below the target and over above it", () => {
    expect(usageResult({ authorized: 20, scheduled: 18 }, "hour")).toEqual({ result: "short", gap: 2 });
    expect(usageResult({ authorized: 100, scheduled: 105 }, "15min")).toEqual({ result: "over", gap: 5 });
    expect(usageResult({ authorized: 40, scheduled: 40 }, "hour")).toEqual({ result: "on_track", gap: 0 });
  });

  it("does not call a target no visit can meet exactly short", () => {
    expect(usageResult({ authorized: 8.33, scheduled: 8.25 }, "hour").result).toBe("on_track");
    expect(usageResult({ authorized: 8.33, scheduled: 8 }, "15min").result).toBe("on_track");
  });
});

describe("VISIT-31 D-153 the cards", () => {
  const row = (client: string, unit: UsageLine["service"]["unit"], authorized: number, scheduled: number): UsageLine => {
    const numbers = { authorized, scheduled, completed: 0, used: 0, approved: 0 };
    return { id: `${client}-${unit}`, client: { id: client, firstName: client, lastName: "Fixture", uci: null }, service: { name: "Consulting", code: "ABC10", unit, kind: null }, who: "consultant", staff: [], numbers, ...usageResult(numbers, unit) };
  };

  it("adds 15-minute units to hours, and keeps one person's extra from hiding another's missing hours", () => {
    const [hours, ...rest] = usageTotals([row("a", "hour", 40, 26), row("b", "15min", 80, 84), row("a", "15min", 8, 4)]);
    expect(rest).toEqual([]);
    expect(hours).toMatchObject({ unit: "hour", short: 15, over: 1, shortFor: 1, overFor: 1 });
    expect(hours!.numbers).toMatchObject({ authorized: 62, scheduled: 48 });
  });

  it("gives days and visits a total of their own", () => {
    expect(usageTotals([row("a", "visit", 4, 4), row("b", "hour", 2, 2), row("c", "day", 1, 0)]).map((t) => t.unit)).toEqual(["hour", "day", "visit"]);
  });
});
