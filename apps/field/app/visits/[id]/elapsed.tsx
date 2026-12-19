"use client";

import { useWords } from "@/components/lang";
import { useMinutes } from "@/lib/use-minutes";

/** Time since check-in in words, counting up: "Here 3 min", "Here 1 h 5 min". */
export function Elapsed({ minutes }: { minutes: number }) {
  const { t, f } = useWords();
  const whole = useMinutes(minutes);
  return (
    <span className="shrink-0 text-lg font-semibold whitespace-nowrap tabular-nums" role="timer" aria-label={t.visit.sinceCheckIn(whole)}>
      {t.visit.here(f.duration(whole))}
    </span>
  );
}
