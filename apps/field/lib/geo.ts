// The phone's location, read once at check-in and once at check-out, never
// between (visit-verification.md, Privacy).
import type { GeoPoint } from "@tendline/contracts";

export type Located = { point: GeoPoint; why: null } | { point: null; why: "blocked" | "unavailable" };

/** One reading, as accurate as the phone can give within the time allowed. */
export function locate(timeoutMs = 15_000): Promise<Located> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ point: null, why: "unavailable" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ point: { lat: p.coords.latitude, lng: p.coords.longitude, accuracyMeters: Math.round(p.coords.accuracy) }, why: null }),
      (e) => resolve({ point: null, why: e.code === e.PERMISSION_DENIED ? "blocked" : "unavailable" }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
