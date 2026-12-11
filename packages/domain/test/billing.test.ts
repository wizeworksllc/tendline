import { describe, expect, it } from "vitest";
import { buildWorksheet, nextMonth, previousMonth, rateOn, type BillAuthorization, type BillRate, type BillVisit } from "../src/index.ts";

const auth: BillAuthorization = { id: "a1", vendorServiceId: "s1", startDate: "2026-11-01", endDate: "2026-11-20", unitsAuthorized: 20, unitsBefore: 0 };
const rates: BillRate[] = [
  { vendorServiceId: "s1", rateCents: 2790, effectiveFrom: "2025-07-01" },
  { vendorServiceId: "s1", rateCents: 2875, effectiveFrom: "2026-11-15" },
];
let n = 0;
const visit = (day: string, units: number, extra: Partial<BillVisit> = {}): BillVisit => ({
  id: `v${++n}`,
  clientId: "c1",
  authorizationId: "a1",
  day,
  start: "10:00",
  end: "11:00",
  units,
  status: "approved",
  ...extra,
});

describe("BILL-01 BILL-03 month-end worksheet", () => {
  it("BILL-01 makes one line per authorization with units per day and the amount", () => {
    const { lines, held } = buildWorksheet([visit("2026-11-03", 4), visit("2026-11-05", 6)], [auth], rates);
    expect(held).toEqual([]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ units: 10, rateCents: 2790, amountCents: 27_900, days: [{ day: "2026-11-03", units: 4 }, { day: "2026-11-05", units: 6 }] });
  });

  it("BILL-02 lists the visits behind each line", () => {
    const a = visit("2026-11-03", 4);
    const b = visit("2026-11-03", 2, { start: "14:00", end: "14:30" });
    const { lines } = buildWorksheet([a, b], [auth], rates);
    expect(lines[0]!.visitIds).toEqual([a.id, b.id]);
    expect(lines[0]!.days).toEqual([{ day: "2026-11-03", units: 6 }]);
  });

  it("BILL-03 holds visits that are not approved or fall outside the authorization's dates", () => {
    const { lines, held } = buildWorksheet(
      [visit("2026-11-03", 4, { status: "submitted" }), visit("2026-11-25", 4), visit("2026-11-04", 4, { status: "scheduled" })],
      [auth],
      rates,
    );
    expect(lines).toEqual([]);
    expect(held.map((h) => h.reason)).toEqual(["not_approved", "outside_dates"]);
  });

  it("BILL-03 bills up to the authorized units and holds the excess", () => {
    const { lines, held } = buildWorksheet([visit("2026-11-03", 8), visit("2026-11-05", 8)], [{ ...auth, unitsBefore: 10 }], rates);
    expect(lines[0]!.units).toBe(10);
    expect(held).toEqual([expect.objectContaining({ day: "2026-11-05", units: 6, reason: "over_units" })]);
  });

  it("BILL-03 holds a visit with no rate for its day", () => {
    const { held } = buildWorksheet([visit("2026-11-03", 4)], [auth], [{ vendorServiceId: "s1", rateCents: 100, effectiveFrom: "2026-12-01" }]);
    expect(held[0]!.reason).toBe("no_rate");
  });

  it("uses the rate in force on each day, and shows no single rate when it changed", () => {
    expect(rateOn(rates, "s1", "2026-11-14")).toBe(2790);
    expect(rateOn(rates, "s1", "2026-11-15")).toBe(2875);
    const { lines } = buildWorksheet([visit("2026-11-14", 1), visit("2026-11-16", 1)], [auth], rates);
    expect(lines[0]).toMatchObject({ rateCents: null, amountCents: 2790 + 2875 });
  });

  it("BILL-04 flags a day with two visits whose times overlap", () => {
    const { lines } = buildWorksheet([visit("2026-11-03", 4), visit("2026-11-03", 4, { start: "10:30", end: "11:30" })], [auth], rates);
    expect(lines[0]!.duplicateDays).toEqual(["2026-11-03"]);
  });

  it("steps months across the year", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(previousMonth("2027-01")).toBe("2026-12");
  });
});
