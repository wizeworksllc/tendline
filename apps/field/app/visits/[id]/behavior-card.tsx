"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { BEHAVIOR_MAX_COUNT, BEHAVIOR_MAX_SECONDS, type BehaviorTally } from "@tendline/contracts";
import { Minus, Plus, Timer, TimerOff } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { listOutbox, OUTBOX_EVENT } from "@/lib/outbox";
import { sendOrQueue } from "@/lib/send-or-queue";
import { saveBehavior } from "./actions";

/** A short pause after the last tap before the tallies are sent, so a run of taps is one save. */
const SAVE_AFTER_MS = 800;

type Saving = "saved" | "pending" | "saving" | "queued" | { error: string };

/** "45 s", "2 min 05 s", "1 h 02 min". */
function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${String(seconds % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/**
 * VISIT-08: count each target behavior from the client's plan as it happens,
 * and time one while it lasts. Tallies save a moment after each tap, and wait
 * on the phone when there is no signal (VISIT-06).
 */
export function BehaviorCard({ visitId, client, initial }: { visitId: string; client: string; initial: BehaviorTally[] }) {
  const words = useWords().t;
  const w = words.visit.behavior;
  const [items, setItems] = useState(initial);
  const [saving, setSaving] = useState<Saving>("saved");
  // The behavior being timed, and when its timer started.
  const [timing, setTiming] = useState<{ behavior: string; since: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const latest = useRef(items);
  // The running timer is kept on the phone, so a reload or a tab the phone closed in the
  // background goes on timing. Only the behavior's place in the list is kept, not its name.
  const timerKey = `tendline:behavior-timer:${visitId}`;
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const kept = JSON.parse(localStorage.getItem(timerKey) ?? "null") as { at: number; since: number } | null;
      const t = kept && latest.current[kept.at];
      if (t && kept.since <= Date.now()) setTiming({ behavior: t.behavior, since: kept.since });
      else localStorage.removeItem(timerKey);
    } catch (e) {
      // Storage turned off (a DOMException) or a kept value that is not ours (a SyntaxError): the timer lives only on this screen.
      if (!(e instanceof DOMException || e instanceof SyntaxError)) throw e;
    }
  }, [timerKey]);
  useEffect(() => {
    if (!restored.current) return;
    try {
      const at = timing ? latest.current.findIndex((t) => t.behavior === timing.behavior) : -1;
      if (timing && at >= 0) localStorage.setItem(timerKey, JSON.stringify({ at, since: timing.since }));
      else localStorage.removeItem(timerKey);
    } catch (e) {
      // Storage turned off or full: a DOMException. The timer still runs on this screen.
      if (!(e instanceof DOMException)) throw e;
    }
  }, [timing, timerKey]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = useRef(0);

  const save = useCallback(async () => {
    timer.current = null;
    const mine = ++run.current;
    setSaving("saving");
    const body = latest.current;
    const sent = await sendOrQueue(() => saveBehavior(visitId, body), "behavior", visitId, { items: body }, { client, what: w.what });
    if (mine !== run.current) return;
    if (sent.queued) return setSaving("queued");
    if (sent.result === null) return setSaving({ error: words.outbox.failed });
    if (sent.result.error !== null) return setSaving({ error: sent.result.error });
    setSaving("saved");
  }, [visitId, client, w.what, words.outbox.failed]);

  function change(behavior: string, f: (t: BehaviorTally) => BehaviorTally) {
    const next = latest.current.map((t) => (t.behavior === behavior ? f(t) : t));
    latest.current = next;
    setItems(next);
    setSaving("pending");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  const step = (behavior: string, by: number) =>
    change(behavior, (t) => ({ ...t, count: Math.min(BEHAVIOR_MAX_COUNT, Math.max(0, t.count + by)) }));

  function toggleTimer(behavior: string) {
    // Stopping adds the time to the behavior; starting another stops the one running.
    if (timing) {
      const add = Math.round((Date.now() - timing.since) / 1000);
      change(timing.behavior, (t) => ({ ...t, seconds: Math.min(BEHAVIOR_MAX_SECONDS, t.seconds + add) }));
    }
    setTiming(timing?.behavior === behavior ? null : { behavior, since: Date.now() });
    setNow(Date.now());
  }

  // The running timer ticks once a second.
  useEffect(() => {
    if (!timing) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timing]);

  // Do not lose taps or a running timer when the phone leaves the page.
  useEffect(() => {
    if (saving !== "pending" && saving !== "saving" && !timing) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, timing]);

  // When waiting tallies leave the phone, say so, or why the office refused them.
  useEffect(() => {
    if (saving !== "queued") return;
    const check = () =>
      void listOutbox().then((all) => {
        const mine = all.find((i) => i.item.kind === "behavior" && i.item.visitId === visitId);
        if (!mine) setSaving("saved");
        else if (mine.refused) setSaving({ error: mine.refused });
      });
    window.addEventListener(OUTBOX_EVENT, check);
    return () => window.removeEventListener(OUTBOX_EVENT, check);
  }, [saving, visitId]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const status = saving === "saved" ? w.saved : saving === "queued" ? w.waitingToSend : typeof saving === "object" ? w.notSaved : w.saving;

  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>{w.title}</Heading>
          <span className="text-sm text-secondary" aria-live="polite">{status}</span>
        </div>
        <p className="text-sm text-secondary">{w.text}</p>
        <List className="-mx-1">
          {items.map((t) => {
            const running = timing?.behavior === t.behavior;
            const seconds = t.seconds + (running ? Math.round((now - timing.since) / 1000) : 0);
            return (
              <ListRow key={t.behavior} className="items-center gap-3 px-1 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <span className="font-semibold">{t.behavior}</span>
                  <Button
                    size="sm"
                    variant={running ? "soft" : "ghost"}
                    color={running ? "primary" : undefined}
                    className="-ms-2 min-h-11 tabular-nums"
                    aria-pressed={running}
                    onClick={() => toggleTimer(t.behavior)}
                  >
                    {running ? <TimerOff aria-hidden /> : <Timer aria-hidden />}
                    {running ? w.stop(lasted(seconds)) : seconds ? w.timed(lasted(seconds)) : w.timeIt}
                  </Button>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <Button
                    size="lg"
                    variant="ghost"
                    className="btn-square"
                    aria-label={w.oneFewer(t.behavior)}
                    disabled={t.count === 0}
                    onClick={() => step(t.behavior, -1)}
                  >
                    <Minus aria-hidden />
                  </Button>
                  <output className="w-9 text-center text-xl font-semibold tabular-nums" aria-label={w.count(t.behavior)}>
                    {t.count}
                  </output>
                  <Button size="lg" className="btn-square" aria-label={w.oneMore(t.behavior)} onClick={() => step(t.behavior, 1)}>
                    <Plus aria-hidden />
                  </Button>
                </span>
              </ListRow>
            );
          })}
        </List>
        {typeof saving === "object" && (
          <Alert role="alert" color="error" variant="soft">
            {saving.error}
          </Alert>
        )}
      </CardBody>
    </Card>
  );
}
