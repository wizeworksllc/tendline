"use client";

import { useEffect, useState } from "react";
import { isCrisisDraft, reopened, type CrisisDraft } from "./crisis-call";
import { DRAFTS_EVENT, listDrafts } from "./outbox";

/** CRISIS-02: the reader's own crisis calls still open on this device, the newest first. Read only while `on`. */
export function useOpenCalls(me: string, on = true): CrisisDraft[] {
  const [calls, setCalls] = useState<CrisisDraft[]>([]);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    const read = () =>
      listDrafts<CrisisDraft>(isCrisisDraft).then(
        (found) => {
          if (!gone) setCalls(found.filter((d) => d.value.by === me).map((d) => reopened(d.value, d.at, Date.now())));
        },
        // Storage turned off: no call is kept here, so there is none to go back to.
        () => undefined,
      );
    void read();
    window.addEventListener(DRAFTS_EVENT, read);
    return () => {
      gone = true;
      window.removeEventListener(DRAFTS_EVENT, read);
    };
  }, [on, me]);
  return calls;
}
