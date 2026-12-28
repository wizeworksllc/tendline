// VISIT-23: who to call and why, how a goal reads, and the hours left on one individual's page.
import { describe, expect, it } from "vitest";
import type { MyClient, MyClientGoal, MyClientVisits } from "@tendline/contracts";
import { fieldFormat, fieldWords, terms } from "@tendline/i18n";
import { addressText, allCalls, comingRows, crisisCalls, goalHow, goalRows, goalTrend, quickCalls, reviewerSaid, unitsText } from "@/lib/individual";

const words = { lang: "en" as const, t: fieldWords("en"), f: fieldFormat("en"), terms: terms("en") };
const home = { addressLine: "2 Fake Street", city: "Clovis", zip: "93611", point: null };
const k: MyClient = {
  today: "2026-12-18",
  client: { id: "c1", firstName: "Ana", lastName: "Fixture" },
  service: null,
  home,
  facility: { id: "f1", name: "Maple Day Program", type: "day_program", phone: "559-555-0100", ...home },
  contacts: [
    { id: "k1", name: "Pat Fixture", relationship: "parent", detail: "Mother", phone: "559-555-0101", language: "es", contactBy: [], releaseExpiresOn: null },
    { id: "k2", name: "Uli Fixture", relationship: "family", detail: "Uncle", phone: null, language: "en", contactBy: [], releaseExpiresOn: "2027-06-30" },
  ],
  bcba: { name: "Bo Boss", phone: "559-555-0102" },
  coordinator: { name: "Cora Coordinator", phone: null },
  crisisPlanId: null,
  next: null,
  age: 9,
  center: "FXC",
  language: "en",
  counts: { serviceLogs: 0, notes: 0, goals: 0, plans: 0, incidents: 0 },
  units: [],
};

describe("one individual's page", () => {
  it("VISIT-23 the Overview rings the desk first, then the BCBA and the family, and only people with a phone", () => {
    expect(quickCalls(k, words).map((c) => [c.name, c.who])).toEqual([
      ["Maple Day Program", "Front desk"],
      ["Bo Boss", "BCBA"],
      ["Pat Fixture", "Mother, speaks Spanish"],
    ]);
    expect(crisisCalls(k, words).map((c) => c.name)).toEqual(["Bo Boss", "Pat Fixture"]);
  });

  it("VISIT-15 VISIT-23 the Profile lists everyone, with what the agency may share", () => {
    expect(allCalls(k, words).map((c) => [c.name, c.who, c.phone !== null])).toEqual([
      ["Pat Fixture", "Mother, speaks for Ana. Speaks Spanish", true],
      ["Uli Fixture", "Uncle, may be told until June 30, 2027", false],
      ["Maple Day Program", "Front desk", true],
      ["Bo Boss", "BCBA", true],
      ["Cora Coordinator", "Service Coordinator", false],
    ]);
  });

  it("GOAL-04 a goal's row compares the last value with the first of its last 8 visits", () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ visitId: `v${i}`, day: `2026-12-${String(i + 1).padStart(2, "0")}`, value: 10 * i, of: 10, noteId: `n${i}` }));
    const trend = goalTrend({ method: "trials", points }, words);
    expect(trend).toMatchObject({ now: "90%", then: { amount: "20%", day: "2026-12-03" } });
    expect(goalTrend({ method: "trials", points: points.slice(0, 1) }, words)).toMatchObject({ now: "0%", then: null });
    expect(goalTrend({ method: "trials", points: [] }, words)).toBeNull();
  });

  it("GOAL-04 D-161 the goals not reached yet come first, then the reached ones, then the met ones", () => {
    const goal = (name: string, status: MyClientGoal["status"], reached: boolean): MyClientGoal => ({ id: name, name, measure: "Tries", method: "trials", target: 80, direction: "at_least", status, reached, from: "2026-12-01", metOn: null, points: [], changes: [] });
    const goals = [goal("Met", "met", true), goal("Reached", "active", true), goal("Active", "active", false)];
    expect(goalRows(goals, undefined).map((g) => g.name)).toEqual(["Active", "Reached", "Met"]);
  });

  it("VISIT-20 D-161 the coming visits start with the next one, and sort by who goes and where", () => {
    const visit = (id: string, day: string, time: string, staff: string, facility: string | null): MyClientVisits["coming"][number] => ({ id, start: { day, time }, end: { day, time }, service: "S", staff, mine: false, location: "home", serviceLogLocation: facility ? { place: "facility", facility: { id: facility, name: facility }, detail: null } : null, underWay: false, late: false });
    const rows = [visit("b", "2026-12-28", "13:00", "Ann", "Maple"), visit("a", "2026-12-28", "09:00", "Zoe", null), visit("c", "2027-01-02", "08:00", "Bea", "Alder")];
    expect(comingRows(rows, undefined, words).map((v) => v.id)).toEqual(["a", "b", "c"]);
    expect(comingRows(rows, "-who", words).map((v) => v.id)).toEqual(["a", "c", "b"]);
    expect(comingRows(rows, "where", words).map((v) => v.id)).toEqual(["c", "a", "b"]);
  });

  it("GOAL-01 the target says which way is better", () => {
    expect(goalHow({ method: "trials", target: 80, direction: "at_least" }, words)).toBe("Correct tries. Target 80% or more");
    expect(goalHow({ method: "count", target: 2, direction: "at_most" }, words)).toBe("Count each time. Target 2 times or fewer");
    expect(goalHow({ method: "duration", target: 5, direction: "at_most" }, words)).toBe("Minutes. Target 5 min or less");
  });

  it("VISIT-15 units of time read as hours, and other units by their own name", () => {
    expect(unitsText({ unit: "15min", left: 53, authorized: 160 }, words.f)).toEqual({ time: true, left: "13.25 hours", of: "40" });
    expect(unitsText({ unit: "hour", left: 1, authorized: 20 }, words.f)).toEqual({ time: true, left: "1 hour", of: "20" });
    expect(unitsText({ unit: "visit", left: 3, authorized: 12 }, words.f)).toEqual({ time: false, left: "3 visits", of: "12" });
  });

  it("VISIT-23 an address needs a street, and a reviewer goes by first name", () => {
    expect(addressText(home)).toBe("2 Fake Street, Clovis 93611");
    expect(addressText({ ...home, addressLine: null })).toBe("");
    expect(reviewerSaid({ by: "Bo Boss", words: "Say how long." }, words.t)).toBe("Bo: “Say how long.”");
    expect(reviewerSaid({ by: null, words: "Say how long." }, words.t)).toBe("“Say how long.”");
  });
});
