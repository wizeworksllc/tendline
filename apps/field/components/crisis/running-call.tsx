"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Status } from "@wizeworks/silicaui-react";
import { callClock } from "@tendline/ui/crisis-frame";
import { useWords } from "@/components/lang";
import { callHref, callSeconds, isCrisisDraft, reopened, type CrisisDraft } from "@/lib/crisis-call";
import { DRAFTS_EVENT, listDrafts } from "@/lib/outbox";
import { useNow } from "@/lib/use-now";

/**
 * CRISIS-02: a crisis call still open on this device, on every page but its
 * own: the clock, the initials and the way back. It is the same call, so it
 * has the band's graphite. The crisis line shows it in its page (`inPage`),
 * since picking a name there changes who the call is about.
 */
export function RunningCall({ me, inPage = false }: { me: string; inPage?: boolean }) {
  const w = useWords().t.crisis;
  const path = usePathname();
  const [calls, setCalls] = useState<CrisisDraft[]>([]);
  const shown = path !== "/crisis/new" && (inPage || path !== "/crisis");

  useEffect(() => {
    if (!shown) return;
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
  }, [shown, me]);

  const now = useNow(0, shown && calls.length > 0);
  if (!shown || !calls.length) return null;
  return (
    <section aria-label={w.openCall} data-running-call="" className={`flex shrink-0 flex-col gap-2 ${inPage ? "" : "mx-4 mt-3 md:mx-8 lg:mx-10 lg:mt-5"}`}>
      {calls.map((d) => {
        const running = d.stage === "call" && d.phoneCall?.seconds == null;
        return (
          <div key={d.clientId} className="flex items-center gap-3 rounded-box bg-neutral py-2.5 pr-2.5 pl-4 text-neutral-content">
            {running && <Status color="error" aria-hidden />}
            <span className="flex min-w-0 flex-1 flex-col leading-snug">
              <span className="font-semibold tabular-nums">{w.aboutCall(d.initials, callClock(callSeconds(d, Math.max(now, d.openedAt))))}</span>
              <span className="text-sm text-neutral-content/80">{running ? (inPage ? w.pickToMove : w.stillRunning) : w.notSaved}</span>
            </span>
            <Link href={callHref(d)} className="btn shrink-0">{w.goBack}</Link>
          </div>
        );
      })}
    </section>
  );
}
