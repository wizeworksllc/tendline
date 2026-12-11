import { describe, expect, it } from "vitest";
import { copyHolidays } from "../src/index.ts";

const LAST_YEAR = [
  { day: "2026-01-01", name: "New Year's Day" },
  { day: "2026-01-19", name: "Martin Luther King Jr. Day" },
  { day: "2026-03-31", name: "César Chávez Day" },
  { day: "2026-05-25", name: "Memorial Day" },
  { day: "2026-07-03", name: "Independence Day (observed)" },
  { day: "2026-09-07", name: "Labor Day" },
  { day: "2026-11-26", name: "Thanksgiving" },
  { day: "2026-11-27", name: "Day after Thanksgiving" },
  { day: "2026-12-24", name: "Christmas Eve" },
  { day: "2026-12-25", name: "Christmas Day" },
  { day: "2026-08-14", name: "Staff training day" },
];

describe("PLAT-07 copy last year's holidays", () => {
  const next = copyHolidays(LAST_YEAR, 2027);
  const on = (name: string) => next.find((h) => h.name.startsWith(name));

  it("moves holidays that fall on a weekday of the month to that weekday next year", () => {
    expect(on("Martin Luther King")?.day).toBe("2027-01-18");
    expect(on("Memorial Day")?.day).toBe("2027-05-31");
    expect(on("Labor Day")?.day).toBe("2027-09-06");
    expect(on("Thanksgiving")?.day).toBe("2027-11-25");
    expect(on("Day after Thanksgiving")?.day).toBe("2027-11-26");
  });

  it("keeps fixed dates and moves a weekend one to the day it is observed", () => {
    expect(on("New Year's Day")?.day).toBe("2027-01-01");
    // July 4, 2027 is a Sunday: observed Monday the 5th.
    expect(on("Independence Day")).toMatchObject({ day: "2027-07-05", name: "Independence Day (observed)" });
    // Dec 25, 2027 is a Saturday: observed Friday the 24th, so Christmas Eve steps back to Thursday.
    expect(on("Christmas Day")).toMatchObject({ day: "2027-12-24", name: "Christmas Day (observed)" });
    expect(on("Christmas Eve")?.day).toBe("2027-12-23");
    expect(on("César Chávez Day")?.day).toBe("2027-03-31");
  });

  it("drops (observed) when the day is the real date again", () => {
    expect(copyHolidays([{ day: "2027-07-05", name: "Independence Day (observed)" }], 2028)).toEqual([
      { day: "2028-07-04", name: "Independence Day", from: "2027-07-05", kept: false },
    ]);
  });

  it("keeps the month and day of a holiday it has no rule for, and says so", () => {
    // Aug 14, 2027 is a Saturday: observed Friday the 13th.
    expect(on("Staff training day")).toMatchObject({ day: "2027-08-13", kept: true });
  });

  it("keeps a copy in its year: a Saturday New Year's Day is observed on Monday the 3rd", () => {
    expect(copyHolidays([{ day: "2027-01-01", name: "New Year's Day" }, { day: "2027-01-01", name: "Año Nuevo" }], 2028).map((h) => h.day)).toEqual([
      "2028-01-03",
    ]);
  });

  it("lists one holiday a day, by date", () => {
    const days = next.map((h) => h.day);
    expect(days).toEqual([...new Set(days)].sort());
  });
});
