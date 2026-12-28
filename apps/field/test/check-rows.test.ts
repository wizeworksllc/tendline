// VISIT-22: the checks before check-in, worked out on the phone, and at check-out, from what the server recorded.
import { describe, expect, it } from "vitest";
import type { PlaceCheck, VisitFlag } from "@tendline/contracts";
import { fieldFormat, fieldWords, terms, type Lang } from "@tendline/i18n";
import { checkOutRows, placeRow, timeRow, unitsRow, type CheckOutFacts } from "../lib/check-rows";
import type { Located } from "../lib/geo";

const words = (lang: Lang = "en") => ({ t: fieldWords(lang), terms: terms(lang), f: fieldFormat(lang) });
const plain = (row: { title: string; text?: string; tone: string; retry?: boolean }) => ({ ...row, title: row.title.replace(/\u00a0/g, " "), text: row.text?.replace(/\u00a0/g, " ") });
const home = { lat: 36.7378, lng: -119.7871, radiusMeters: null };
const check: PlaceCheck = { address: home, places: [], radiusMeters: 150 };
const at = (lat: number, accuracyMeters = 20): Located => ({ point: { lat, lng: home.lng, accuracyMeters }, why: null });
const place = (located: Located | null, more: Partial<Parameters<typeof placeRow>[0]> = {}) =>
  plain(placeRow({ located, permission: "granted", check, accuracyLimit: 100, address: "1 Fake Lane, Fresno", ...more }, words()));

describe("before check-in", () => {
  it("VISIT-22 says the right place with the address, and when the address is new", () => {
    expect(place(at(home.lat))).toMatchObject({ tone: "ok", title: "You are at the right location", text: "1 Fake Lane, Fresno" });
    expect(place(at(home.lat), { moved: true }).text).toBe("1 Fake Lane, Fresno. New address since your last visit.");
  });

  it("VISIT-22 VISIT-04 says how far away, and that the check-in still goes through", () => {
    const row = place(at(home.lat + 0.0058));
    expect(row).toMatchObject({ tone: "warning", title: "You are 0.4 miles away", retry: true });
    expect(row.text).toBe("From 1 Fake Lane, Fresno. You can still check in, and your supervisor reviews the visit.");
  });

  it("VISIT-22 a saved location counts as the right one", () => {
    const there = home.lat + 0.02;
    expect(place(at(there), { check: { ...check, places: [{ lat: there, lng: home.lng, radiusMeters: null }] } }).tone).toBe("ok");
  });

  it("VISIT-22 waits while the phone looks, and warns when the location is blocked, rough or the address is not on the map", () => {
    expect(place(null)).toMatchObject({ tone: "wait" });
    expect(place(null).retry).toBeFalsy();
    expect(place(at(home.lat, 900))).toMatchObject({ tone: "warning", title: "Your location is rough", retry: true });
    expect(place(at(home.lat), { check: { ...check, address: null } })).toMatchObject({ tone: "warning", title: "The address isn’t on the map" });
    expect(place({ point: null, why: "blocked" }, { permission: "denied" })).toMatchObject({ tone: "warning", title: "Your location is blocked", retry: true });
  });

  it("VISIT-22 VISIT-01 reads the time against the booking", () => {
    const time = (minutesFromStart: number, late = false) => plain(timeRow({ minutesFromStart, booked: { day: "2026-12-14", time: "15:30" }, windowMinutes: 30, late }, words()));
    expect(time(-3)).toMatchObject({ tone: "ok", title: "On time", text: "Starts in 3 min, at 3:30 PM" });
    expect(time(5)).toMatchObject({ tone: "ok", title: "On time", text: "Booked for 3:30 PM" });
    expect(time(18, true)).toMatchObject({ tone: "warning", title: "18 min late", text: "Was due at 3:30 PM" });
    expect(time(45)).toMatchObject({ tone: "warning", title: "45 min late" });
    expect(time(-3000)).toMatchObject({ tone: "warning", title: "Not today", text: "Mon, Dec 14, 3:30 PM" });
    expect(time(-95)).toMatchObject({ tone: "warning", title: "1 h 35 min early" });
  });

  it("VISIT-22 AUTH-03 says the units left, and when they are too few for the booked time", () => {
    const units = (left: number) => plain(unitsRow({ left, bookedMinutes: 60, unit: "hour" }, words()));
    expect(units(1.5)).toMatchObject({ tone: "ok", title: "1.5 hours left", text: "Enough for this visit" });
    expect(units(0.5)).toMatchObject({ tone: "warning", text: "This visit takes 1 hour. Call the office before you start." });
    expect(units(0)).toMatchObject({ tone: "warning", title: "No units left" });
  });
});

describe("at check-out", () => {
  const mine = (flags: VisitFlag[], more: Partial<CheckOutFacts> = {}): CheckOutFacts => ({
      unitsLeft: 11.2,
      unitsSoFar: 2,
      address: { line: "2180 Orchard Ave", city: "Fresno" },
      visit: { flags, checkIn: { day: "2026-12-14", time: "11:00" }, scheduledStart: { day: "2026-12-14", time: "11:00" }, checkInMethod: "qr", service: { unit: "hour" }, client: { firstName: "Flow" } },
      ...more,
    });
  const rows = (m: CheckOutFacts, lang: Lang = "en") => checkOutRows(m, words(lang)).map(plain);

  it("VISIT-22 lists the four checks when all pass", () => {
    expect(rows(mine([])).map((r) => [r.tone, r.title])).toEqual([["ok", "Right location"], ["ok", "On time"], ["ok", "Code scanned"], ["ok", "Enough hours"]]);
  });

  it("VISIT-22 a flag takes the place of its check, with the number, and what it means is said once", () => {
    const got = rows(mine([{ code: "OUTSIDE_RADIUS", meters: 643, radiusMeters: 150 }, { code: "OFF_SCHEDULE", minutes: 40 }]));
    const bad = got.filter((r) => r.tone === "warning");
    expect(bad.map((r) => r.title)).toEqual(expect.arrayContaining(["You checked in 0.4 miles away", "40 min late"]));
    expect(got.filter((r) => r.text?.includes("Your supervisor reviews this visit."))).toHaveLength(1);
  });

  it("VISIT-22 AUTH-03 warns when the visit comes to more than the authorization has left", () => {
    const got = rows(mine([], { unitsLeft: 1, unitsSoFar: 2 }));
    expect(got.find((r) => r.title === "Not enough units")).toMatchObject({ tone: "warning" });
  });

  it("VISIT-22 PLAT-08 reads in Spanish", () => {
    expect(rows(mine([]), "es").map((r) => r.title)).toContain("Ubicación correcta");
  });
});
