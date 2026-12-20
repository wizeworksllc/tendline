"use client";

import { useEffect, useState } from "react";

/** The device's time, each second while `on`. Starts at `start`, so the server and the first paint agree. */
export function useNow(start: number, on = true): number {
  const [now, setNow] = useState(start);
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}
