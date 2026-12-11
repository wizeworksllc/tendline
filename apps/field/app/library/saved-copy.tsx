"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

const subscribe = (on: () => void) => {
  window.addEventListener("online", on);
  window.addEventListener("offline", on);
  return () => {
    window.removeEventListener("online", on);
    window.removeEventListener("offline", on);
  };
};

/** CONTENT-05: with no signal the service worker shows the copy kept on the phone; this says so. */
export function SavedCopy() {
  const { t } = useWords();
  const offline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
  if (!offline) return null;
  return (
    <p role="status" className="flex items-center gap-2 rounded-field bg-base-200 px-3 py-2 text-sm">
      <WifiOff aria-hidden className="size-4 shrink-0" />
      {t.library.savedCopy}
    </p>
  );
}
