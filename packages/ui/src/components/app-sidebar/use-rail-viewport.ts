"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 1024px) and (max-width: 1279.98px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** True between 1024 and 1279 px, where the sidebar defaults to the rail (§11). */
export function useRailViewport(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
