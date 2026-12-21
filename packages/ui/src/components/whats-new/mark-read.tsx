"use client";

import { useEffect } from "react";
import { guardAppUpdated } from "../app-updated/app-updated";

/** REL-18: opening the page reads its releases. `version` is the newest one, or null when nothing is unread. */
export function MarkRead({ version, action }: { version: string | null; action: (version: string) => Promise<void> }) {
  useEffect(() => {
    if (!version) return;
    action(version).catch((e: unknown) => {
      if (guardAppUpdated(e)) return;
      // With no signal the releases stay unread, and the next visit reads them.
      if (!(e instanceof TypeError)) throw e;
    });
  }, [version, action]);
  return null;
}
