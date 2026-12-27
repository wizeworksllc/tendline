import { describe, expect, it } from "vitest";
import { entryFormHref, entryHref, hourRows, timeHref, type HourShow } from "../lib/time";
import { payCents, travelRows } from "../lib/travel";

describe("TIME-01 the Time page (D-101)", () => {
  it("TIME-01 keeps the week in the address, and gives an entry and its form their own (D-152)", () => {
    expect(timeHref()).toBe("/time");
    expect(timeHref("2026-12-07")).toBe("/time?week=2026-12-07");
    expect(entryHref("e1")).toBe("/time/e1");
    expect(entryFormHref("e1", "2026-12-07")).toBe("/time/e1/edit?week=2026-12-07");
    expect(entryFormHref(null)).toBe("/time/new");
  });

  it("TIME-01 D-159 lists visits and other work together, the newest day first, and by any column", () => {
    const visits = [
      { id: "v1", name: "Bea", day: "2026-12-14", start: "09:00", minutes: 120 },
      { id: "v2", name: "Ana", day: "2026-12-16", start: "13:00", minutes: 60 },
    ];
    const entries = [
      { id: "e1", name: "Driving", day: "2026-12-16", start: "08:00", minutes: 45, status: "submitted" as const },
      { id: "e2", name: "Meeting", day: "2026-12-14", start: "15:00", minutes: 30, status: "sent_back" as const },
    ];
    const ids = (show: HourShow, sort?: string) => hourRows(visits, entries, show, sort, (r) => r.x.name).map((r) => r.x.id);
    expect(ids("all")).toEqual(["v2", "e1", "e2", "v1"]);
    expect(ids("visits")).toEqual(["v2", "v1"]);
    expect(ids("other")).toEqual(["e1", "e2"]);
    expect(ids("all", "work")).toEqual(["v2", "v1", "e1", "e2"]);
    expect(ids("all", "-hours")).toEqual(["v1", "v2", "e1", "e2"]);
    // What was sent back is the person's to fix.
    expect(ids("all", "status")[0]).toBe("e2");
    expect(hourRows([], [], "all", undefined, () => "")).toEqual([]);
  });
});

describe("EXP-05 Mileage and expenses (D-159)", () => {
  const row = (id: string, day: string, miles: number, mileageCents: number | null, cents: number[]) => ({ id, name: id, day, miles, mileageCents, expenses: cents.map((amountCents, i) => ({ id: `${id}${i}`, category: "other" as const, amountCents, note: null, receipt: false })) });
  const rows = [row("a", "2026-12-01", 10, 700, []), row("b", "2026-12-03", 0, null, [500, 900]), row("c", "2026-12-02", 4, null, [])];
  it("EXP-05 D-159 each tile keeps its own rows, and a row pays its miles and expenses", () => {
    expect(travelRows(rows, "all", undefined).map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(travelRows(rows, "miles", undefined).map((x) => x.id)).toEqual(["c", "a"]);
    expect(travelRows(rows, "expenses", undefined).map((x) => x.id)).toEqual(["b"]);
    expect(travelRows(rows, "all", "-pays").map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(rows.map(payCents)).toEqual([700, 1400, 0]);
  });
});
