import { describe, expect, it } from "vitest";
import { entryFormHref, entryHref, groupHours, timeHref } from "../lib/time";

describe("TIME-01 the Time page (D-101)", () => {
  it("TIME-01 keeps the week in the address, and gives an entry and its form their own (D-152)", () => {
    expect(timeHref()).toBe("/time");
    expect(timeHref("2026-12-07")).toBe("/time?week=2026-12-07");
    expect(entryHref("e1")).toBe("/time/e1");
    expect(entryFormHref("e1", "2026-12-07")).toBe("/time/e1/edit?week=2026-12-07");
    expect(entryFormHref(null)).toBe("/time/new");
  });

  it("TIME-01 TIME-03 groups visits and other work by day, latest day first, and leaves time sent back out of a day's hours", () => {
    const visits = [
      { id: "v1", day: "2026-12-14", start: "09:00", minutes: 120 },
      { id: "v2", day: "2026-12-16", start: "13:00", minutes: 60 },
    ];
    const entries = [
      { id: "e1", day: "2026-12-16", start: "08:00", minutes: 45, status: "submitted" as const },
      { id: "e2", day: "2026-12-14", start: "15:00", minutes: 30, status: "sent_back" as const },
    ];
    const days = groupHours(visits, entries);
    expect(days.map((d) => d.day)).toEqual(["2026-12-16", "2026-12-14"]);
    expect(days[0]!.rows.map((r) => r.x.id)).toEqual(["e1", "v2"]);
    expect(days[0]!.minutes).toBe(105);
    expect(days[1]!.minutes).toBe(120);
    expect(groupHours([], [])).toEqual([]);
  });
});
