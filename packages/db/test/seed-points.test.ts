// VISIT-02, VISIT-07: a seeded visit agrees with its own checks and its note.
import { describe, expect, it } from "vitest";
import type { NoteField, VisitFlag } from "@tendline/contracts";
import { locationFlags, metersBetween } from "@tendline/domain";
import { random } from "../src/dev-seed/random.ts";
import { DAY_CLOSES, DAY_OPENS, pointNear, SLOTS, seededMeters } from "../src/dev-seed/visits.ts";
import { placeAnswer } from "../src/dev-seed/notes.ts";

const home = { lat: 36.75, lng: -119.8 };
const limits = { radiusMeters: 150, gpsAccuracyMeters: 100, scheduleWindowMinutes: 60, clockSkewMinutes: 5 };

describe("VISIT-02 seeded check-in points", () => {
  it("VISIT-02 puts a point the asked distance from the place", () => {
    const r = random("points");
    // Within 2 m, or 0.2% over long distances (a flat-earth step on a round one).
    for (const m of [10, 60, 450, 13_000]) expect(Math.abs(metersBetween(pointNear(r, home, m), home) - m)).toBeLessThan(Math.max(2, m * 0.002));
  });

  it("VISIT-02 a visit seeded as passed passes the real location check", () => {
    const r = random("passed");
    for (let i = 0; i < 50; i++) {
      const at = pointNear(r, home, seededMeters(r, null));
      expect(locationFlags({ ...at, accuracyMeters: 20 }, { ...home, radiusMeters: null }, limits)).toEqual([]);
    }
  });

  it("VISIT-02 a visit seeded outside the radius fails it with the same distance", () => {
    const r = random("outside");
    const flag: VisitFlag = { code: "OUTSIDE_RADIUS", meters: 450, radiusMeters: 150 };
    const at = pointNear(r, home, seededMeters(r, flag));
    const [found] = locationFlags({ ...at, accuracyMeters: 10 }, { ...home, radiusMeters: null }, limits);
    expect(found?.code).toBe("OUTSIDE_RADIUS");
    expect(Math.abs((found as { meters: number }).meters - 450)).toBeLessThan(2);
  });
});

describe("VISIT-07 seeded note place", () => {
  const field: NoteField = { key: "location", label: "Location of session", kind: "choice", required: true, options: ["Home", "School", "Community", "Facility"] };

  it("VISIT-07 the note's place is the visit's place", () => {
    const r = random("place");
    expect(placeAnswer(r, field, "home")).toBe("Home");
    expect(placeAnswer(r, field, "community")).toBe("Community");
    expect(placeAnswer(r, field, "facility")).toBe("Facility");
  });

  it("VISIT-07 a template without the visit's place still gets one of its own choices", () => {
    const r = random("place");
    const fbs = { ...field, options: ["Home", "School", "Community"] };
    expect(fbs.options).toContain(placeAnswer(r, fbs, "facility"));
  });
});

describe("VISIT-01 seeded visit hours", () => {
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

  it("VISIT-01 every seeded start falls inside the made-up working day", () => {
    // The latest jitter is 30 minutes; the repair step removes anything outside DAY_OPENS to DAY_CLOSES.
    for (const slot of SLOTS) {
      expect(slot).toBeGreaterThanOrEqual(minutes(DAY_OPENS));
      expect(slot + 30).toBeLessThan(minutes(DAY_CLOSES));
    }
  });
});
