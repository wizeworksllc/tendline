import { useSyncExternalStore } from "react";

/** Tailwind's md: under it a screen is laid out for a phone. */
const PHONE = "(width < 48rem)";
const watch = (tell: () => void) => {
  const q = window.matchMedia(PHONE);
  q.addEventListener("change", tell);
  return () => q.removeEventListener("change", tell);
};

/** For what CSS can't do: another role or another overlay on a phone. False on the server. */
export const usePhone = () => useSyncExternalStore(watch, () => window.matchMedia(PHONE).matches, () => false);
