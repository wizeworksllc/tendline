import { describe, expect, it } from "vitest";
import { dayPeriod, mondayOf, weekPeriod } from "../app/visits/periods";
import { addVisitBack, addVisitHref, visitFrom } from "../app/visits/schedule-link";
import { staffWords } from "@tendline/i18n";

// VISIT-01, D-169: every Add visit button opens one form with what to start from, ids and fixed words only.
describe("the Add visit form's address (VISIT-01, D-169)", () => {
  it("VISIT-01 holds the day, the person, the individual and the screen, and leaves out what is not given", () => {
    expect(addVisitHref({})).toBe("/visits/new");
    expect(addVisitHref({ client: "c1" })).toBe("/visits/new?client=c1");
    expect(addVisitHref({ day: "2026-12-22", staff: undefined, from: "day" })).toBe("/visits/new?day=2026-12-22&from=day");
  });

  it("VISIT-01 Cancel goes back to the individual, then the screen named, then the list", () => {
    expect(addVisitBack({ client: "c1", from: "week" })).toBe("/individuals/c1");
    expect(addVisitBack({ from: "today" })).toBe("/today");
    expect(addVisitBack({ from: "map" })).toBe("/visits/map");
    expect(addVisitBack({})).toBe("/visits/list");
  });

  it("VISIT-01 a screen not on the list counts as none", () => {
    expect(visitFrom("week")).toBe("week");
    expect(visitFrom("https://example.com")).toBeUndefined();
    expect(visitFrom("toString")).toBeUndefined();
    expect(visitFrom(undefined)).toBeUndefined();
  });
});

describe("the dates in the visits search bar (VISIT-01, D-169)", () => {
  it("VISIT-01 the week steps by seven days from its Monday, and this week stays out of the address", () => {
    // 2026-12-27 is a Sunday: its week starts on Monday 21.
    expect(mondayOf("2026-12-27")).toBe("2026-12-21");
    const w = staffWords("en").visits;
    const now = weekPeriod("2026-12-21", "2026-12-26", w, (d) => d);
    expect(now.reset).toBeUndefined();
    expect(now.after).toEqual({ week: "2026-12-28" });
    const next = weekPeriod("2026-12-28", "2026-12-26", w, (d) => d);
    expect(next.before).toEqual({ week: "" });
    expect(next.reset).toEqual({ week: "" });
  });

  it("VISIT-01 the day steps by one, and today stays out of the address", () => {
    const now = dayPeriod("2026-12-31", "2026-12-31", staffWords("en"), (d) => d);
    expect(now.after).toEqual({ day: "2027-01-01" });
    expect(dayPeriod("2027-01-01", "2026-12-31", staffWords("en"), (d) => d).before).toEqual({ day: "" });
  });
});
