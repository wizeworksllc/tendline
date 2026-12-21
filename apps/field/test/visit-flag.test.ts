// VISIT-04 VISIT-05 PLAT-08: what the visit screen says about a flagged check-in.
// No location and a real distance read differently; off schedule says late or early against the booking.
import { describe, expect, it } from "vitest";
import { checkInFlags } from "@tendline/domain";
import { fieldFormat, fieldWords, terms, type Lang } from "@tendline/i18n";
import { flagLine } from "../lib/visit-flag";

const words = (lang: Lang) => ({ t: fieldWords(lang), terms: terms(lang), f: fieldFormat(lang) });
const booked = { day: "2026-12-14", time: "08:30" };
const plain = (text: string) => text.replace(/\u00a0/g, " ");
const limits = { radiusMeters: 150, gpsAccuracyMeters: 100, scheduleWindowMinutes: 30, clockSkewMinutes: 5 };
const facts = { card: null, address: { lat: 36.7378, lng: -119.7871, radiusMeters: null }, minutesFromStart: 225, inAuthorization: true, deviceTime: new Date(0), serverTime: new Date(0) };

describe("visit screen flag lines", () => {
  it("VISIT-04 PLAT-08 a manual check-in with no location says no location recorded, never away from the address", () => {
    const flags = checkInFlags({ ...facts, point: null }, limits);
    expect(flags.map((x) => x.code)).toEqual(["MANUAL_CHECKIN", "NO_LOCATION", "OFF_SCHEDULE"]);
    const lines = flags.map((x) => plain(flagLine(x, booked, words("en"))));
    expect(lines).toEqual(["Code not scanned: manual check-in", "No location recorded", "Late · was due 8:30 AM"]);
    expect(lines.join(" ")).not.toMatch(/away|from the address/);
  });

  it("VISIT-04 PLAT-08 a check-in beyond the radius says how far, in feet or miles", () => {
    const point = { lat: 36.7578, lng: -119.7871, accuracyMeters: 20 };
    const [away] = checkInFlags({ ...facts, point, minutesFromStart: 0, card: "match" }, limits);
    expect(away!.code).toBe("OUTSIDE_RADIUS");
    expect(flagLine(away!, booked, words("en"))).toBe("Checked in 1.4 miles from the address");
    expect(flagLine({ code: "OUTSIDE_RADIUS", meters: 380, radiusMeters: 150 }, booked, words("en"))).toBe("Checked in 0.2 miles from the address");
    expect(flagLine({ code: "OUTSIDE_RADIUS", meters: 2400, radiusMeters: 150 }, booked, words("es"))).toBe("Llegada a 1.5 millas de la dirección");
  });

  it("PLAT-08 off schedule says late with the Today words, or early, against the booking", () => {
    expect(plain(flagLine({ code: "OFF_SCHEDULE", minutes: 225 }, booked, words("en")))).toBe(plain(fieldWords("en").home.late(fieldFormat("en").clock("08:30"))));
    expect(plain(flagLine({ code: "OFF_SCHEDULE", minutes: -90 }, { day: "2026-12-14", time: "14:00" }, words("en")))).toBe("Early · booked for 2:00 PM");
    expect(plain(flagLine({ code: "OFF_SCHEDULE", minutes: 225 }, booked, words("es")))).toBe("Tarde · era a las 8:30 a. m.");
    expect(plain(flagLine({ code: "OFF_SCHEDULE", minutes: -90 }, { day: "2026-12-14", time: "14:00" }, words("es")))).toBe("Temprano · programada a las 2:00 p. m.");
  });
});
