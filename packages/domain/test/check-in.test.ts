import { describe, expect, it } from "vitest";
import { checkInFlags, checkOutFlags, locationFlags, metersBetween, usablePoint, usualMinutes } from "../src/check-in.ts";

const limits = { radiusMeters: 150, gpsAccuracyMeters: 100, scheduleWindowMinutes: 60, clockSkewMinutes: 5 };
const home = { lat: 36.33, lng: -119.29, radiusMeters: null };
const now = new Date("2026-12-10T16:04:00Z");
/** About `m` metres north of the address. */
const north = (m: number, accuracyMeters = 10) => ({ lat: home.lat + m / 111_195, lng: home.lng, accuracyMeters });

describe("VISIT-02 check-in checks", () => {
  it("takes a location that can't be used as no location, and never throws", () => {
    const good = { lat: 36.33, lng: -119.29, accuracyMeters: 12 };
    expect(usablePoint({ lat: 36.33000049, lng: -119.29, accuracyMeters: 11.6 })).toEqual(good);
    // Rough, but it still says something: kept, and flagged LOW_GPS_ACCURACY.
    expect(usablePoint({ ...good, accuracyMeters: 100_000 })).toEqual({ ...good, accuracyMeters: 100_000 });
    for (const accuracyMeters of [100_001, Infinity, NaN, -1, null, undefined, "12"]) expect(usablePoint({ ...good, accuracyMeters })).toBeNull();
    for (const lat of [90.1, NaN, null]) expect(usablePoint({ ...good, lat })).toBeNull();
    expect(usablePoint({ ...good, lng: -181 })).toBeNull();
    for (const raw of [null, undefined, "nowhere", 4, []]) expect(usablePoint(raw)).toBeNull();
  });

  it("measures metres between two points", () => {
    expect(metersBetween(home, north(380))).toBeGreaterThanOrEqual(379);
    expect(metersBetween(home, north(380))).toBeLessThanOrEqual(381);
  });

  it("passes a code scan at the address, on time, with the right clock", () => {
    const flags = checkInFlags(
      { card: "match", point: north(40), address: home, minutesFromStart: 4, inAuthorization: true, deviceTime: now, serverTime: now },
      limits,
    );
    expect(flags).toEqual([]);
  });

  it("gives the phone the benefit of its accuracy, and uses the address's own radius", () => {
    expect(locationFlags(north(200, 60), home, limits)).toEqual([]);
    expect(locationFlags(north(380), home, limits)).toEqual([{ code: "OUTSIDE_RADIUS", meters: 380, radiusMeters: 150 }]);
    expect(locationFlags(north(380), { ...home, radiusMeters: 400 }, limits)).toEqual([]);
  });

  it("VISIT-03 passes near one of the client's saved community places, with no home point too", () => {
    const park = { lat: home.lat + 2000 / 111_195, lng: home.lng, radiusMeters: null };
    expect(locationFlags(north(2050), home, limits, [park])).toEqual([]);
    expect(locationFlags(north(2050), null, limits, [park])).toEqual([]);
    expect(locationFlags(north(1000), null, limits, [park])).toEqual([{ code: "NO_ADDRESS_POINT" }]);
    expect(locationFlags(north(1000), home, limits, [park])[0]!.code).toBe("OUTSIDE_RADIUS");
    // A rough fix is still a flag: its distance can't be trusted.
    expect(locationFlags(north(2050, 300), home, limits, [park])).toEqual([{ code: "LOW_GPS_ACCURACY", accuracyMeters: 300 }]);
  });

  it("flags a rough fix, and never passes a check it can't make", () => {
    expect(locationFlags(north(20, 240), home, limits)).toEqual([{ code: "LOW_GPS_ACCURACY", accuracyMeters: 240 }]);
    expect(locationFlags(null, home, limits)).toEqual([{ code: "NO_LOCATION" }]);
    expect(locationFlags(north(20), null, limits)).toEqual([{ code: "NO_ADDRESS_POINT" }]);
  });

  it("VISIT-04 VISIT-05 names each failed check: a manual check-in, a wrong card, the schedule, dates and the clock", () => {
    const flags = checkInFlags(
      {
        card: null,
        point: north(20),
        address: home,
        minutesFromStart: 75,
        inAuthorization: false,
        deviceTime: new Date(now.getTime() + 9 * 60_000),
        serverTime: now,
      },
      limits,
    );
    expect(flags.map((f) => f.code)).toEqual(["MANUAL_CHECKIN", "OUTSIDE_AUTH_DATES", "OFF_SCHEDULE", "CLOCK_SKEW"]);
    expect(flags[2]).toEqual({ code: "OFF_SCHEDULE", minutes: 75 });
    expect(flags[3]).toEqual({ code: "CLOCK_SKEW", minutes: 9 });
    const other = checkInFlags({ card: "other_client", point: north(20), address: home, minutesFromStart: 0, inAuthorization: true, deviceTime: now, serverTime: now }, limits);
    expect(other).toEqual([{ code: "CARD_MISMATCH" }]);
  });
});

describe("VISIT-02 check-out checks", () => {
  const base = { point: north(30), address: home, minutes: 70, scheduledMinutes: 60, units: 5, unitsLeft: 20, deviceTime: now, serverTime: now };

  it("passes a visit near its booked length with units to spare", () => {
    expect(usualMinutes(60)).toEqual([30, 90]);
    expect(checkOutFlags(base, limits, [])).toEqual([]);
  });

  it("flags an unusual length and units past the authorization", () => {
    const flags = checkOutFlags({ ...base, minutes: 140, units: 9, unitsLeft: 6.5 }, limits, []);
    expect(flags).toEqual([
      { code: "DURATION_UNUSUAL", minutes: 140, usualMinutes: [30, 90] },
      { code: "UNITS_EXCEEDED", units: 2.5 },
    ]);
  });

  it("does not raise a code twice", () => {
    const flags = checkOutFlags({ ...base, point: north(500) }, limits, [{ code: "OUTSIDE_RADIUS", meters: 400, radiusMeters: 150 }]);
    expect(flags).toEqual([]);
  });
});
