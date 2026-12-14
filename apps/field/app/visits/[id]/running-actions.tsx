"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { FileText } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { locate } from "@/lib/geo";
import { isOffline } from "@/lib/outbox";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { checkOut } from "./actions";

/**
 * VISIT-06: a running visit with no signal. The note and check-out screens hold
 * client details, so the phone never keeps them and they can't open offline.
 * This screen is already open, so with no signal the note opens here (it is on
 * the page, hidden under 1024 px) and the visit ends from here into the outbox.
 * With a signal, both buttons go to their own screens as before.
 */
const SHOW_NOTE = "tendline:show-note";

/** The note card on the visit screen: always shown from 1024 px; on a phone only once asked for with no signal. */
export function NoteSlot({ className, children }: { className: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const show = () => {
      setOpen(true);
      requestAnimationFrame(() => {
        box.current?.scrollIntoView({ block: "start" });
        box.current?.querySelector<HTMLElement>("textarea, input, [role=checkbox]")?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(SHOW_NOTE, show);
    return () => window.removeEventListener(SHOW_NOTE, show);
  }, []);
  return (
    <div ref={box} className={`${open ? "order-2 scroll-mt-20" : "hidden"} lg:block ${className}`}>
      {children}
    </div>
  );
}

export function RunningActions({ visitId, client, noteHere, className }: { visitId: string; client: string; noteHere: boolean; className: string }) {
  const router = useRouter();
  const { t } = useWords();
  const w = t.visit.offline;
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function note(e: MouseEvent) {
    if (!noteHere || !isOffline()) return;
    e.preventDefault();
    window.dispatchEvent(new Event(SHOW_NOTE));
  }

  function end(e: MouseEvent) {
    if (!isOffline()) return;
    e.preventDefault();
    setError(null);
    setConfirming(true);
  }

  async function endHere() {
    setPending(true);
    const where = await locate();
    const body = { point: where.point, deviceTime: new Date().toISOString() };
    // The signal may be back by now: then it sends at once, as from the check-out screen.
    const sent = await sendOrQueue(() => checkOut(visitId, body), "check_out", visitId, body, { client });
    if (sent.queued) return openOutbox();
    const result = sent.result ?? { error: t.checkout.failed };
    if (result.error !== null) {
      setError(result.error);
      setPending(false);
      return;
    }
    router.replace(`/visits/${visitId}/note`);
  }

  return (
    <>
      <div className={`grid grid-cols-2 gap-2 ${className}`}>
        <Button render={<Link href={`/visits/${visitId}/note`} onClick={note} />} size="lg" className={noteHere ? "lg:hidden" : ""}>
          <FileText aria-hidden />
          {t.visit.writeNote}
        </Button>
        <Button render={<Link href={`/visits/${visitId}/check-out`} onClick={end} />} color="primary" size="lg">
          {t.visit.endVisit}
        </Button>
      </div>
      <ConsequenceDialog
        open={confirming}
        onOpenChange={(o) => !o && setConfirming(false)}
        title={w.endTitle(client)}
        lines={[
          { tone: "main", result: w.kept, detail: w.keptText },
          { tone: "resolve", result: w.sends, detail: w.sendsText },
          { tone: "none", result: w.later, detail: w.laterText },
        ]}
        error={error}
        pending={pending}
        onConfirm={() => void endHere()}
        confirmLabel={w.endNow}
        cancelLabel={w.keepGoing}
        pendingLabel={w.ending}
        loadingLabel=""
      />
    </>
  );
}
