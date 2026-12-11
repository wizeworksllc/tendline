"use client";
// D-26: the device's time zone, kept in a cookie so each app's server can ask
// the API for times on this device's clock. It is written when a page loads
// and again when the tab comes back into view, so a laptop that slept through
// a flight wakes on the new clock. Nothing is stored about the person.
import { useEffect } from "react";
import { cleanZone, TIME_ZONE_COOKIE } from "@tendline/contracts";

const read = () =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${TIME_ZONE_COOKIE}=`))
    ?.slice(TIME_ZONE_COOKIE.length + 1) ?? null;

/**
 * Renders nothing. When the device's zone is not the one in the cookie, it
 * writes the cookie and calls `refresh`, so the page is drawn again on the
 * right clock. A browser that refuses the cookie is left alone: no loop.
 */
export function TimeZoneSync({ refresh }: { refresh: () => void }) {
  useEffect(() => {
    const sync = () => {
      const zone = cleanZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      if (!zone) return;
      const had = read();
      if (had === zone) return;
      const secure = location.protocol === "https:" ? "; secure" : "";
      // A bare IANA name ("America/Denver"): letters, digits, _ + - and /, all safe in a cookie.
      document.cookie = `${TIME_ZONE_COOKIE}=${zone}; path=/; max-age=31536000; samesite=lax${secure}`;
      if (read() === zone) refresh();
    };
    sync();
    const onShow = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refresh]);
  return null;
}
