import { describe, expect, it } from "vitest";
import { commuteOff, mileageCents, mileageEdited, tripStart, workedOutMiles, mayChangeCosts } from "../src/mileage.ts";

const rules = { mileageStart: "home" as const, mileageDeductCommute: true, mileageFlagPercent: 10 };

describe("EXP-01 trips", () => {
  it("starts the day's first trip at home, or not at all when the agency counts from the first visit", () => {
    expect(tripStart(null, rules)).toBe("home");
    expect(tripStart("visit", rules)).toBe("visit");
    expect(tripStart("session", rules)).toBe("session");
    expect(tripStart(null, { ...rules, mileageStart: "first_visit" })).toBe("none");
  });

  it("takes the usual commute off the first trip from home only, never below zero", () => {
    expect(workedOutMiles("home", 12.4, 5, rules)).toBe(7.4);
    expect(workedOutMiles("visit", 12.4, 5, rules)).toBe(12.4);
    expect(workedOutMiles("home", 3, 5, rules)).toBe(0);
    expect(commuteOff("home", 12.4, 5, { ...rules, mileageDeductCommute: false })).toBe(0);
    expect(workedOutMiles("none", null, 5, rules)).toBe(0);
    expect(workedOutMiles("visit", null, 5, rules)).toBeNull();
  });
});

describe("EXP-02 edits", () => {
  it("flags an edit past the agency's percent, and miles claimed where none were worked out", () => {
    expect(mileageEdited(10, 10.9, rules)).toBe(false);
    expect(mileageEdited(10, 11.2, rules)).toBe(true);
    expect(mileageEdited(10, 8.5, rules)).toBe(true);
    expect(mileageEdited(null, 4, rules)).toBe(true);
    expect(mileageEdited(null, 0, rules)).toBe(false);
  });
});

describe("EXP-04 pay", () => {
  it("pays the miles at the rate, in cents", () => {
    expect(mileageCents(2.4, 725)).toBe(174);
    expect(mileageCents(10, 700)).toBe(700);
  });
});

describe("EXP-02 EXP-03 who may change the miles and expenses (D-164)", () => {
  it("EXP-02 is open until paid; once billed it is the office's", () => {
    expect([mayChangeCosts(null, true), mayChangeCosts(null, false)]).toEqual([true, true]);
    expect([mayChangeCosts("invoiced", true), mayChangeCosts("invoiced", false)]).toEqual([false, true]);
    expect([mayChangeCosts("paid", true), mayChangeCosts("paid", false)]).toEqual([false, false]);
  });
});
