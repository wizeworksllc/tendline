// LMS-06, PLAT-01: how far the video uploads in this tab are, so "Are you still
// there?" can say that signing out stops one. The course builder sets it.
import { useSyncExternalStore } from "react";

let percent: number | null = null;
const listeners = new Set<() => void>();

/** The uploads' progress, 0 to 99, or null when none is running. */
export function setUploading(next: number | null): void {
  if (next === percent) return;
  percent = next;
  for (const tell of listeners) tell();
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** The progress of the uploads running in this tab, or null. */
export const useUploading = (): number | null => useSyncExternalStore(subscribe, () => percent, () => null);
