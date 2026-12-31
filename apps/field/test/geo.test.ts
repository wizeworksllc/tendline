// VISIT-02 PLAT-08: the location line on check-in says what is really going on.
// While the browser still asks, it asks calmly; "not found" only after a real failure.
import { afterEach, describe, expect, it, vi } from "vitest";
import { locate, placeState, type Located } from "../lib/geo";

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

describe("VISIT-02 VISIT-03 one reading always ends, whatever the browser does", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const browser = (getCurrentPosition: (found: (p: { coords: object }) => void) => void) => vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

  it("sends a good reading, rounded", async () => {
    browser((found) => found({ coords: { latitude: 35.37, longitude: -119.02, accuracy: 12.4 } }));
    expect(await locate()).toEqual(at(12));
  });

  it("takes a reading that can't be used as not found, never as a point", async () => {
    for (const accuracy of [250_000, NaN, Infinity, undefined]) {
      browser((found) => found({ coords: { latitude: 35.37, longitude: -119.02, accuracy } }));
      expect(await locate()).toEqual(failed("unavailable"));
    }
  });

  it("stops waiting when the browser never answers", async () => {
    vi.useFakeTimers();
    browser(() => {});
    const waiting = locate();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await waiting).toEqual(failed("timeout"));
  });
});
