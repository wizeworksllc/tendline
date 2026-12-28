"use client";

import { useEffect } from "react";

/** SCHED-05: where the week's days are stacked, this week opens at today, not at Monday. Beside each other, nothing moves. */
export function ScrollToToday({ id }: { id: string }) {
  useEffect(() => {
    const day = document.getElementById(id);
    const before = day?.previousElementSibling;
    if (!day || !before || before.getBoundingClientRect().top === day.getBoundingClientRect().top) return;
    day.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
