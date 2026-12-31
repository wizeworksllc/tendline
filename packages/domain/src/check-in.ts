// The checks at check-in and check-out (VISIT-02, VISIT-05,
// docs/03-architecture/visit-verification.md). Pure: the API gathers the
// facts, these decide the flags. A check that can't be made is a flag, never
// a pass.
import type { GeoPoint, VisitFlag } from "@tendline/contracts";

/** The limits an agency sets on Settings > Visit verification. */
export interface CheckLimits {
  radiusMeters: number;
  gpsAccuracyMeters: number;
  scheduleWindowMinutes: number;
  clockSkewMinutes: number;
}

/** Where the client's address is on the map, and its own radius if it has one. */
export interface AddressPoint {
  lat: number;
  lng: number;
  radiusMeters: number | null;
}

/** A reading rougher than this says nothing about where the phone is. */
const WORST_ACCURACY_METERS = 100_000;

/**
 * The location a device reported, or null when it can't be used: a number
 * missing, not a number or out of range, or a reading too rough to mean
 * anything. A computer can report any of these. A bad reading is no location,
 * which flags the visit (NO_LOCATION); it never stops a check-in or check-out.
 * The consultant app and the API ask the same, so both say the same.
 */
export function usablePoint(raw: unknown): GeoPoint | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { lat, lng, accuracyMeters } = raw as Record<string, unknown>;
  const within = (x: unknown, min: number, max: number): x is number => typeof x === "number" && x >= min && x <= max;
  if (!within(lat, -90, 90) || !within(lng, -180, 180) || !within(accuracyMeters, 0, WORST_ACCURACY_METERS)) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), accuracyMeters: Math.round(accuracyMeters) };
}

/** Great-circle metres between two points, rounded. */
export function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)));
}

/**
 * The location check. A rough fix flags LOW_GPS_ACCURACY on its own: its
 * distance can't be trusted. Otherwise the phone may be anywhere inside its
 * reported accuracy, so it is outside only when even the nearest edge is.
 * Near one of the client's saved community places (0090) it passes too.
 * The consultant app asks the same before check-in (VISIT-22).
 */
export function locationFlags(point: GeoPoint | null, address: AddressPoint | null, limits: Pick<CheckLimits, "radiusMeters" | "gpsAccuracyMeters">, places: readonly AddressPoint[] = []): VisitFlag[] {
  if (!point) return [{ code: "NO_LOCATION" }];
  if (!address && !places.length) return [{ code: "NO_ADDRESS_POINT" }];
  if (point.accuracyMeters > limits.gpsAccuracyMeters) return [{ code: "LOW_GPS_ACCURACY", accuracyMeters: Math.round(point.accuracyMeters) }];
  if (places.some((p) => metersBetween(point, p) - point.accuracyMeters <= (p.radiusMeters ?? limits.radiusMeters))) return [];
  if (!address) return [{ code: "NO_ADDRESS_POINT" }];
  const radius = address.radiusMeters ?? limits.radiusMeters;
  const meters = metersBetween(point, address);
  return meters - point.accuracyMeters > radius ? [{ code: "OUTSIDE_RADIUS", meters, radiusMeters: radius }] : [];
}

/** CLOCK_SKEW: the phone's clock against the server's, when the phone is online. */
export function clockFlags(deviceTime: Date, serverTime: Date, limits: CheckLimits): VisitFlag[] {
  const minutes = Math.round((deviceTime.getTime() - serverTime.getTime()) / 60_000);
  return Math.abs(minutes) > limits.clockSkewMinutes ? [{ code: "CLOCK_SKEW", minutes }] : [];
}

export interface CheckInFacts {
  /**
   * null for a manual check-in. "site": at a facility with no visit code (VISIT-10),
   * where the location check against the facility's address is the proof.
   */
  card: "match" | "other_client" | "inactive" | "site" | null;
  point: GeoPoint | null;
  address: AddressPoint | null;
  /** The client's saved community places; none for a visit at a facility. */
  places?: readonly AddressPoint[];
  /** Minutes from the scheduled start to the check-in: negative is early. */
  minutesFromStart: number;
  /** The visit's day falls inside its authorization's dates. */
  inAuthorization: boolean;
  deviceTime: Date;
  serverTime: Date;
}

/** Every flag a check-in raises, in the order of the checks table. */
export function checkInFlags(f: CheckInFacts, limits: CheckLimits): VisitFlag[] {
  const flags: VisitFlag[] = [];
  if (f.card === null) flags.push({ code: "MANUAL_CHECKIN" });
  else if (f.card === "other_client") flags.push({ code: "CARD_MISMATCH" });
  else if (f.card === "inactive") flags.push({ code: "CARD_INACTIVE" });
  flags.push(...locationFlags(f.point, f.address, limits, f.places));
  if (!f.inAuthorization) flags.push({ code: "OUTSIDE_AUTH_DATES" });
  if (Math.abs(f.minutesFromStart) > limits.scheduleWindowMinutes) flags.push({ code: "OFF_SCHEDULE", minutes: f.minutesFromStart });
  flags.push(...clockFlags(f.deviceTime, f.serverTime, limits));
  return flags;
}

/** A visit's usual length: half to one and a half times the time it was booked for. */
export function usualMinutes(scheduledMinutes: number): [number, number] {
  return [Math.round(scheduledMinutes * 0.5), Math.round(scheduledMinutes * 1.5)];
}

export interface CheckOutFacts {
  point: GeoPoint | null;
  address: AddressPoint | null;
  places?: readonly AddressPoint[];
  minutes: number;
  scheduledMinutes: number;
  units: number;
  /** Units the authorization has left before this visit. */
  unitsLeft: number;
  deviceTime: Date;
  serverTime: Date;
}

/**
 * The flags check-out adds to the ones from check-in. A code already raised
 * at check-in is not raised twice.
 */
export function checkOutFlags(f: CheckOutFacts, limits: CheckLimits, already: readonly VisitFlag[]): VisitFlag[] {
  const usual = usualMinutes(f.scheduledMinutes);
  const found: VisitFlag[] = [...locationFlags(f.point, f.address, limits, f.places)];
  if (f.minutes < usual[0] || f.minutes > usual[1]) found.push({ code: "DURATION_UNUSUAL", minutes: f.minutes, usualMinutes: usual });
  if (f.units > f.unitsLeft) found.push({ code: "UNITS_EXCEEDED", units: Math.round((f.units - Math.max(0, f.unitsLeft)) * 100) / 100 });
  found.push(...clockFlags(f.deviceTime, f.serverTime, limits));
  const seen = new Set(already.map((x) => x.code));
  return found.filter((x) => !seen.has(x.code) && (seen.add(x.code), true));
}
