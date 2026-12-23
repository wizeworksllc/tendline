import { describe, expect, it } from "vitest";
import { scheduleBack, scheduleFrom, scheduleHref } from "../app/visits/schedule-link";

// VISIT-01 (D-131, form pages): every Schedule visit button opens the page with what to start from, ids and fixed words only.
describe("the Schedule visit page's address (VISIT-01, D-131)", () => {
  it("VISIT-01 holds the day, the person, the individual and the screen, and leaves out what is not given", () => {
    expect(scheduleHref({})).toBe("/visits/new");
    expect(scheduleHref({ client: "c1" })).toBe("/visits/new?client=c1");
    expect(scheduleHref({ day: "2026-12-22", staff: undefined, from: "day" })).toBe("/visits/new?day=2026-12-22&from=day");
  });

  it("VISIT-01 Cancel goes back to the individual, then the screen named, then the schedule", () => {
    expect(scheduleBack({ client: "c1", from: "week" })).toBe("/individuals/c1");
    expect(scheduleBack({ from: "today" })).toBe("/today");
    expect(scheduleBack({ from: "map" })).toBe("/visits/map");
    expect(scheduleBack({})).toBe("/visits");
  });

  it("VISIT-01 a screen not on the list counts as none", () => {
    expect(scheduleFrom("week")).toBe("week");
    expect(scheduleFrom("https://example.com")).toBeUndefined();
    expect(scheduleFrom("toString")).toBeUndefined();
    expect(scheduleFrom(undefined)).toBeUndefined();
  });
});
