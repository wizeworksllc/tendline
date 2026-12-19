"use client";

import { useEffect, useState } from "react";

/**
 * Whole minutes since check-in, counting up. Starts from the server's count so
 * it never jumps, ticks within the minute, and catches up at once when the
 * phone wakes or the tab comes back.
 */
export function useMinutes(minutes: number): number {
  const [shown, setShown] = useState(minutes);
  useEffect(() => {
    const start = Date.now();
    const tick = () => setShown(minutes + (Date.now() - start) / 60_000);
    const id = setInterval(tick, 15_000);
    const seen = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("focus", tick);
    };
  }, [minutes]);
  return Math.floor(shown);
}
