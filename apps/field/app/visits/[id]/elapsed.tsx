"use client";

import { useEffect, useState } from "react";
import { useWords } from "@/components/lang";

/** Time since check-in, ticking each minute. Starts from the server's count so it never jumps. */
export function Elapsed({ minutes }: { minutes: number }) {
  const { t, f } = useWords();
  const [shown, setShown] = useState(minutes);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setShown(minutes + (Date.now() - start) / 60_000), 15_000);
    return () => clearInterval(id);
  }, [minutes]);
  return (
    <span className="font-mono text-2xl tabular-nums" role="timer" aria-label={t.visit.sinceCheckIn(Math.floor(shown))}>
      {f.elapsed(shown)}
    </span>
  );
}
