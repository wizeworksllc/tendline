// VISIT-02 PLAT-08: the location line on check-in says what is really going on.
// While the browser still asks, it asks calmly; "not found" only after a real failure.
import { describe, expect, it } from "vitest";
import { placeState, type Located } from "../lib/geo";

const LIMIT = 100;
const at = (accuracyMeters: number): Located => ({ point: { lat: 35.37, lng: -119.02, accuracyMeters }, why: null });
const failed = (why: "blocked" | "unavailable" | "timeout"): Located => ({ point: null, why });

describe("VISIT-02 PLAT-08 the check-in location line", () => {
  it("asks for the location while the browser's question is open, not a warning", () => {
    expect(placeState(null, "prompt", LIMIT)).toBe("asking");
    // Closed without an answer: still a question to answer, not a failure.
    expect(placeState(failed("blocked"), "prompt", LIMIT)).toBe("asking");
    expect(placeState(failed("timeout"), "prompt", LIMIT)).toBe("asking");
  });

  it("is finding while the phone looks, once it is allowed", () => {
    expect(placeState(null, "granted", LIMIT)).toBe("finding");
    expect(placeState(null, "unknown", LIMIT)).toBe("finding");
  });

  it("says the location is blocked when the browser says so", () => {
    expect(placeState(null, "denied", LIMIT)).toBe("blocked");
    expect(placeState(failed("blocked"), "unknown", LIMIT)).toBe("blocked");
    expect(placeState(failed("blocked"), "denied", LIMIT)).toBe("blocked");
  });

  it("says not found only after a real failure: no position, or out of time", () => {
    expect(placeState(failed("unavailable"), "granted", LIMIT)).toBe("notFound");
    expect(placeState(failed("timeout"), "granted", LIMIT)).toBe("notFound");
    expect(placeState(failed("timeout"), "unknown", LIMIT)).toBe("notFound");
  });

  it("reads a position as found or rough against the agency's limit", () => {
    expect(placeState(at(12), "granted", LIMIT)).toBe("found");
    expect(placeState(at(250), "granted", LIMIT)).toBe("rough");
    expect(placeState(at(12), "unknown", LIMIT)).toBe("found");
  });
});
