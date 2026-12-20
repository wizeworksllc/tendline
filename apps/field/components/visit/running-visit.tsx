"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { Button, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import type { FieldWords } from "@tendline/i18n";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { AlertTriangle, CircleStop } from "@tendline/ui/icons";
import { checkOut } from "@/app/visits/[id]/actions";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { useWords } from "@/components/lang";
import { locate } from "@/lib/geo";
import { isOffline } from "@/lib/outbox";
import { openOutbox, sendOrQueue } from "@/lib/send-or-queue";
import { FOOTER_MAIN } from "./footer";

export interface NoteProgress {
  done: number;
  of: number;
}
type SaveFirst = Map<VisitTab, () => Promise<boolean>>;
interface Running {
  /** The note says how far it is, for its tab and the footer. */
  onNote: (p: NoteProgress) => void;
  /** What has to be saved before the visit ends, by its tab. */
  beforeEnd: SaveFirst;
}
const RunningContext = createContext<Running | null>(null);

/** Run this before the visit ends: stop a timer, send what still waits for its moment. It answers false when that did not save. */
export function useBeforeEnd(part: VisitTab, save: () => Promise<boolean>) {
  const all = useContext(RunningContext)?.beforeEnd;
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    if (!all) return;
    all.set(part, () => latest.current());
    return () => void all.delete(part);
  }, [all, part]);
}

export function useNoteProgress(progress: NoteProgress) {
  const tell = useContext(RunningContext)?.onNote;
  const { done, of } = progress;
  useEffect(() => tell?.({ done, of }), [tell, done, of]);
}

/** Tailwind's md: under it the visit is four tabs. */
const PHONE = "(width < 48rem)";
const watchPhone = (tell: () => void) => {
  const q = window.matchMedia(PHONE);
  q.addEventListener("change", tell);
  return () => q.removeEventListener("change", tell);
};

export type VisitTab = keyof FieldWords["visit"]["tabs"];

/**
 * VISIT-21: the visit while it runs. A phone has four tabs under the time, so
 * nothing is a long scroll away; a tablet has the record across the top with
 * the note beside the plan; from 1024 px the plan, the last visit and who to
 * call are a side column. Every part is on the page once, at every width, and
 * keeps its values when the tab changes. So with no signal the note and the
 * record still work, and the visit ends from here into the outbox (VISIT-06).
 */
export function RunningVisit({
  visitId,
  client,
  first,
  flagged,
  noteProgress,
  strip,
  time,
  record,
  note,
  plan,
  details,
  crisisLine,
}: {
  visitId: string;
  client: string;
  first: string | undefined;
  flagged: boolean;
  noteProgress: NoteProgress | null;
  strip: ReactNode;
  time: ReactNode;
  record: ReactNode;
  note: ReactNode;
  plan: ReactNode;
  details: ReactNode;
  crisisLine: ReactNode;
}) {
  const { t } = useWords();
  const w = t.visit;
  // In the order of the tabs. A part with nothing in it has no tab.
  const parts: Record<VisitTab, ReactNode> = { record, note, plan, details };
  const tabs = (Object.keys(parts) as VisitTab[]).filter((id) => parts[id]);
  const [tab, setTab] = useState<VisitTab>(tabs.find((id) => id === first) ?? tabs[0]!);
  const [progress, setProgress] = useState(noteProgress);
  const [beforeEnd] = useState<SaveFirst>(() => new Map());
  const running = useMemo<Running>(() => ({ onNote: setProgress, beforeEnd }), [beforeEnd]);
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches, () => false);

  // On a phone each part is a tab panel; wider, they are simply on the page.
  const pane = (id: VisitTab, className = "") =>
    parts[id] && (
      <div id={`visit-${id}`} className={`flex min-w-0 flex-col gap-4 lg:gap-5 ${tab === id ? "" : "max-md:hidden"} ${className}`} {...(phone ? { role: "tabpanel", "aria-labelledby": `visit-tab-${id}` } : {})}>
        {parts[id]}
      </div>
    );

  return (
    <RunningContext value={running}>
      <div className="sticky top-14 z-10 border-b border-base-300 bg-base-100 md:hidden">
        {strip}
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as VisitTab);
            window.scrollTo({ top: 0 });
          }}
        >
          <TabsList aria-label={w.parts} scrollable={false} className="flex w-full border-b-0">
            {tabs.map((id) => (
              <TabsTab key={id} value={id} id={`visit-tab-${id}`} aria-controls={`visit-${id}`} className="inline-flex min-h-12 flex-auto items-center justify-center gap-1 px-1 whitespace-nowrap">
                {w.tabs[id]}
                {id === "note" && progress && progress.of > 0 && <span className="text-xs font-normal text-secondary">{w.partOf(progress.done, progress.of)}</span>}
                {id === "details" && flagged && (
                  <>
                    <AlertTriangle aria-hidden className="size-4 text-warning" />
                    <span className="sr-only">, {w.flagged}</span>
                  </>
                )}
              </TabsTab>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <main className={`${PAGE} grid content-start gap-4 pb-32 md:grid-cols-2 md:items-start md:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:pb-12`}>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
          <div className="max-md:hidden md:col-span-2">{time}</div>
          {pane("record", "md:col-span-2")}
          {pane("note")}
        </div>
        <div className={`contents md:flex md:min-w-0 md:flex-col md:gap-5 ${note ? "" : "md:max-lg:col-span-2"}`}>
          {pane("plan")}
          {pane("details")}
        </div>
      </main>
      <ActionFooter>
        {progress && progress.of > 0 && <p className="text-sm text-secondary max-md:hidden">{progress.done < progress.of ? w.noteLeft(progress.done, progress.of) : w.noteReady}</p>}
        <div className="flex flex-wrap gap-2">
          {crisisLine}
          <EndVisit visitId={visitId} client={client} beforeEnd={beforeEnd} onNotSaved={setTab} />
        </div>
      </ActionFooter>
    </RunningContext>
  );
}

/**
 * To the check-out screen with a signal. That screen holds client details, so
 * the phone never keeps it and it can't open with no signal: then the visit
 * ends from here, into the outbox (VISIT-06). What was just typed or tapped is
 * saved first. When that fails, the first press shows the part with the reason;
 * a second press ends the visit all the same, because the time must stop.
 */
function EndVisit({ visitId, client, beforeEnd, onNotSaved }: { visitId: string; client: string; beforeEnd: SaveFirst; onNotSaved: (part: VisitTab) => void }) {
  const router = useRouter();
  const { t } = useWords();
  const w = t.visit.offline;
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const told = useRef(false);

  const saveFirst = useCallback(async () => {
    const parts = await Promise.all([...beforeEnd].map(async ([part, save]) => ((await save()) ? null : part)));
    return parts.find((part) => part !== null) ?? null;
  }, [beforeEnd]);

  async function end(e: MouseEvent) {
    e.preventDefault();
    if (pending) return;
    if (isOffline()) {
      setError(null);
      setConfirming(true);
      return;
    }
    setPending(true);
    const notSaved = await saveFirst();
    setPending(false);
    if (notSaved && !told.current) {
      told.current = true;
      onNotSaved(notSaved);
      return;
    }
    router.push(`/visits/${visitId}/check-out`);
  }

  async function endHere() {
    setPending(true);
    await saveFirst();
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
      <Button render={<Link href={`/visits/${visitId}/check-out`} onClick={(e) => void end(e)} aria-busy={pending && !confirming} />} color="primary" size="lg" className={FOOTER_MAIN}>
        <CircleStop aria-hidden />
        {t.visit.endVisit}
      </Button>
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
