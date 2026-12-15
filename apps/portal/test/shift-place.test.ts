// PORTAL-04: each roster view is its own address and keeps its day, so a shift opened from a view goes back to it.
import { describe, expect, it } from "vitest";
import { addMonths, holdsToday, mondayOf, monthEnd, placeHref, placeOf, placeQuery, stepOf } from "@/app/shifts/place";

describe("roster views in the address (PORTAL-04)", () => {
  it("PORTAL-04 each view has its own address with its day, today left out", () => {
    expect(placeHref({ view: "week", on: "2026-12-14" }, "2026-12-14")).toBe("/shifts");
    expect(placeHref({ view: "month", on: "2027-03-02" }, "2026-12-14")).toBe("/shifts/month?on=2027-03-02");
    expect(placeHref({ view: "day", on: "2026-12-15" }, "2026-12-14")).toBe("/shifts/day?on=2026-12-15");
    expect(placeHref({ view: "list", on: "2026-12-14", q: "Kou" }, "2026-12-14")).toBe("/shifts/list?q=Kou");
    // The search belongs to the List only.
    expect(placeHref({ view: "day", on: "2026-12-14", q: "Kou" }, "2026-12-14")).toBe("/shifts/day");
  });

  it("PORTAL-04 a shift's page reads the view it came from, and an unknown view is the Week", () => {
    expect(placeQuery({ view: "month", on: "2027-03-02" })).toBe("view=month&on=2027-03-02");
    expect(placeOf({ view: "list", on: "2027-03-02", q: " Lia " }, "2026-12-14")).toEqual({ view: "list", on: "2027-03-02", q: "Lia" });
    expect(placeOf({ view: "year", on: "not-a-day" }, "2026-12-14")).toEqual({ view: "week", on: "2026-12-14", q: undefined });
  });

  it("PORTAL-04 the arrows step by the view's unit: a month, a week or a day", () => {
    expect(stepOf("week", "2026-12-14", 1)).toBe("2026-12-21");
    expect(stepOf("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(stepOf("month", "2027-01-31", 1)).toBe("2027-02-28");
    expect(stepOf("list", "2027-03-15", -1)).toBe("2027-02-15");
    expect(addMonths("2026-12-14", 1)).toBe("2027-01-14");
    expect(mondayOf("2027-01-10")).toBe("2027-01-04");
    expect(monthEnd("2028-02-10")).toBe("2028-02-29");
  });

  it("PORTAL-04 Today shows only when the view has moved off today", () => {
    expect(holdsToday("week", "2026-12-20", "2026-12-14")).toBe(true);
    expect(holdsToday("week", "2026-12-21", "2026-12-14")).toBe(false);
    expect(holdsToday("month", "2026-12-01", "2026-12-14")).toBe(true);
    expect(holdsToday("day", "2026-12-15", "2026-12-14")).toBe(false);
  });
});
