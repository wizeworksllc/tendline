// The phone's location, read once at check-in and once at check-out, never
// between (visit-verification.md, Privacy).
import type { GeoPoint } from "@tendline/contracts";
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

/** One reading, as accurate as the phone can give within the time allowed. */
export function locate(timeoutMs = 15_000): Promise<Located> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ point: null, why: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ point: { lat: p.coords.latitude, lng: p.coords.longitude, accuracyMeters: Math.round(p.coords.accuracy) }, why: null }),
      (e) => resolve({ point: null, why: e.code === e.PERMISSION_DENIED ? "blocked" : e.code === e.TIMEOUT ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
