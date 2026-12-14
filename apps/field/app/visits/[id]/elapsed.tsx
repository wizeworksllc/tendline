"use client";

import { useEffect, useState } from "react";
import { useWords } from "@/components/lang";

/**
 * Time since check-in in words, counting up: "Here 3 min", "Here 1 h 5 min".
 * Starts from the server's count so it never jumps, ticks within the minute,
 * and catches up at once when the phone wakes or the tab comes back.
 */
export function Elapsed({ minutes }: { minutes: number }) {
  const { t, f } = useWords();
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
  const whole = Math.floor(shown);
  return (
    <span className="shrink-0 text-lg font-semibold whitespace-nowrap tabular-nums" role="timer" aria-label={t.visit.sinceCheckIn(whole)}>
      {t.visit.here(f.duration(whole))}
    </span>
  );
}
