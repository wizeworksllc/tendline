// The phone's location, read once at check-in and once at check-out, never
// between (visit-verification.md, Privacy).
import type { GeoPoint } from "@tendline/contracts";
import { usablePoint } from "@tendline/domain";
import type { Permission } from "./permission";

export type Located = { point: GeoPoint; why: null } | { point: null; why: "blocked" | "unavailable" | "timeout" };

/**
 * What the location line says. "asking": the browser's question is still open
 * (or was closed without an answer), so the line asks, calmly, for the location.
 * "notFound" only follows a real failure: no position, or the time ran out.
 */
export type PlaceState = "finding" | "asking" | "found" | "rough" | "blocked" | "notFound";

export function placeState(located: Located | null, permission: Permission, limitMeters: number): PlaceState {
  if (located?.point) return located.point.accuracyMeters > limitMeters ? "rough" : "found";
  if (permission === "denied") return "blocked";
  if (permission === "prompt") return "asking";
  if (!located) return "finding";
  return located.why === "blocked" ? "blocked" : "notFound";
}

const TIMEOUT_MS = 15_000;

/**
 * One reading, as accurate as the phone can give within the time allowed. It may never
 * settle: the browser's clock does not run while its question waits for an answer.
 */
export function reading(timeoutMs = TIMEOUT_MS): Promise<Located> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ point: null, why: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = usablePoint({ lat: coords.latitude, lng: coords.longitude, accuracyMeters: coords.accuracy });
        resolve(point ? { point, why: null } : { point: null, why: "unavailable" });
      },
      (e) => resolve({ point: null, why: e.code === e.PERMISSION_DENIED ? "blocked" : e.code === e.TIMEOUT ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}

/** The reading, or none once the wait is over: a check-in or check-out never waits for ever on the location. */
export function settled(under: Promise<Located>, waitMs = TIMEOUT_MS + 1_000): Promise<Located> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ point: null, why: "timeout" }), waitMs);
    void under.then((l) => {
      clearTimeout(timer);
      resolve(l);
    });
  });
}

/** One reading to send now. */
export const locate = (): Promise<Located> => settled(reading());
