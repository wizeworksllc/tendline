"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import { GOAL_MAX_COUNT, GOAL_MAX_SECONDS, type GoalData, type VisitGoal } from "@tendline/contracts";
import { Check, Minus, Plus, Timer, TimerOff, Undo2, X } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { listOutbox, OUTBOX_EVENT } from "@/lib/outbox";
import { sendOrQueue } from "@/lib/send-or-queue";
import { saveGoals } from "./actions";

/** A short pause after the last tap before the data is sent, so a run of taps is one save. */
const SAVE_AFTER_MS = 800;

type Saving = "saved" | "pending" | "saving" | "queued" | { error: string };
type Row = VisitGoal & { trialsTaken: Array<"correct" | "incorrect"> };

/** "45 s", "2 min 05 s", "1 h 02 min". */
function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${String(seconds % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/**
 * GOAL-02 (D-72): take data for the client's goals during the visit: a counter
 * for a count or a rate, a timer for minutes, and correct and incorrect taps
 * for trials. Like behavior data, it saves a moment after each tap and waits on
 * the phone when there is no signal (VISIT-06). Only goals touched in this visit
 * are sent, so a goal not worked on draws no point on its chart.
 */
export function GoalsCard({ visitId, client, initial }: { visitId: string; client: string; initial: VisitGoal[] }) {
  const { t: words, terms } = useWords();
  const w = words.visit.goals;
  const b = words.visit.behavior;
  const [items, setItems] = useState<Row[]>(() => initial.map((g) => ({ ...g, trialsTaken: [] })));
  const [saving, setSaving] = useState<Saving>("saved");
  const [timing, setTiming] = useState<{ goal: string; since: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const latest = useRef(items);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = useRef(0);
  // A running timer is kept on the phone by the goal's place in the list, never its name.
  const timerKey = `tendline:goal-timer:${visitId}`;
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const kept = JSON.parse(localStorage.getItem(timerKey) ?? "null") as { at: number; since: number } | null;
      const g = kept && latest.current[kept.at];
      if (g && g.goal.method === "duration" && kept.since <= Date.now()) setTiming({ goal: g.goal.id, since: kept.since });
      else localStorage.removeItem(timerKey);
    } catch (e) {
      if (!(e instanceof DOMException || e instanceof SyntaxError)) throw e;
    }
  }, [timerKey]);
  useEffect(() => {
    if (!restored.current) return;
    try {
      const at = timing ? latest.current.findIndex((g) => g.goal.id === timing.goal) : -1;
      if (timing && at >= 0) localStorage.setItem(timerKey, JSON.stringify({ at, since: timing.since }));
      else localStorage.removeItem(timerKey);
    } catch (e) {
      if (!(e instanceof DOMException)) throw e;
    }
  }, [timing, timerKey]);

  const save = useCallback(async () => {
    timer.current = null;
    const mine = ++run.current;
    setSaving("saving");
    const body: GoalData[] = latest.current.filter((g) => g.taken).map((g) => g.data);
    const sent = await sendOrQueue(() => saveGoals(visitId, body), "goals", visitId, { items: body }, { client, what: w.what });
    if (mine !== run.current) return;
    if (sent.queued) return setSaving("queued");
    if (sent.result === null) return setSaving({ error: words.outbox.failed });
    if (sent.result.error !== null) return setSaving({ error: sent.result.error });
    setSaving("saved");
  }, [visitId, client, w.what, words.outbox.failed]);

  function change(goal: string, f: (g: Row) => Row) {
    const next = latest.current.map((g) => (g.goal.id === goal ? { ...f(g), taken: true } : g));
    latest.current = next;
    setItems(next);
    setSaving("pending");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
  const step = (goal: string, by: number) => change(goal, (g) => ({ ...g, data: { ...g.data, count: clamp(g.data.count + by, GOAL_MAX_COUNT) } }));
  const trial = (goal: string, kind: "correct" | "incorrect") =>
    change(goal, (g) => ({ ...g, data: { ...g.data, [kind]: clamp(g.data[kind] + 1, GOAL_MAX_COUNT) }, trialsTaken: [...g.trialsTaken, kind] }));
  const takeBack = (goal: string) =>
    change(goal, (g) => {
      const last = g.trialsTaken.at(-1);
      if (!last) return g;
      return { ...g, data: { ...g.data, [last]: clamp(g.data[last] - 1, GOAL_MAX_COUNT) }, trialsTaken: g.trialsTaken.slice(0, -1) };
    });

  function toggleTimer(goal: string) {
    if (timing) {
      const add = Math.round((Date.now() - timing.since) / 1000);
      change(timing.goal, (g) => ({ ...g, data: { ...g.data, seconds: clamp(g.data.seconds + add, GOAL_MAX_SECONDS) } }));
    }
    setTiming(timing?.goal === goal ? null : { goal, since: Date.now() });
    setNow(Date.now());
  }

  useEffect(() => {
    if (!timing) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timing]);

  useEffect(() => {
    if (saving !== "pending" && saving !== "saving" && !timing) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, timing]);

  useEffect(() => {
    if (saving !== "queued") return;
    const check = () =>
      void listOutbox().then((all) => {
        const mine = all.find((i) => i.item.kind === "goals" && i.item.visitId === visitId);
        if (!mine) setSaving("saved");
        else if (mine.refused) setSaving({ error: mine.refused });
      });
    window.addEventListener(OUTBOX_EVENT, check);
    return () => window.removeEventListener(OUTBOX_EVENT, check);
  }, [saving, visitId]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const status = saving === "saved" ? b.saved : saving === "queued" ? b.waitingToSend : typeof saving === "object" ? b.notSaved : b.saving;

  return (
    <Card>
      <CardBody className="gap-1 pb-2">
        <div className="flex items-center justify-between gap-3">
          <Heading level={2} size={6}>{w.title}</Heading>
          <span className="text-sm text-secondary" aria-live="polite">{status}</span>
        </div>
        <p className="text-sm text-secondary">{w.text}</p>
        <List className="-mx-1">
          {items.map((g) => {
            const { id, name, method, target } = g.goal;
            const unit = terms.goalUnit[method];
            const running = timing?.goal === id;
            const seconds = g.data.seconds + (running ? Math.round((now - timing.since) / 1000) : 0);
            const tried = g.data.correct + g.data.incorrect;
            return (
              <ListRow key={id} className="flex-wrap items-center gap-x-3 gap-y-1 px-1 py-2.5">
                <span className="flex min-w-0 flex-1 basis-40 flex-col items-start">
                  <span className="font-semibold">{name}</span>
                  <span className="text-sm text-secondary">
                    {terms.goalMethod[method]} · {w.target(`${target}${unit}`)}
                  </span>
                </span>
                {(method === "count" || method === "rate") && (
                  <span className="flex shrink-0 items-center gap-1">
                    <Button size="lg" variant="ghost" className="btn-square" aria-label={w.oneFewer(name)} disabled={g.data.count === 0} onClick={() => step(id, -1)}>
                      <Minus aria-hidden />
                    </Button>
                    <output className="w-9 text-center text-xl font-semibold tabular-nums" aria-label={w.count(name)}>
                      {g.data.count}
                    </output>
                    <Button size="lg" className="btn-square" aria-label={w.oneMore(name)} onClick={() => step(id, 1)}>
                      <Plus aria-hidden />
                    </Button>
                  </span>
                )}
                {method === "duration" && (
                  <Button
                    size="lg"
                    variant={running ? "soft" : undefined}
                    color={running ? "primary" : undefined}
                    className="shrink-0 tabular-nums"
                    aria-pressed={running}
                    onClick={() => toggleTimer(id)}
                  >
                    {running ? <TimerOff aria-hidden /> : <Timer aria-hidden />}
                    {running ? b.stop(lasted(seconds)) : seconds ? b.timed(lasted(seconds)) : b.timeIt}
                  </Button>
                )}
                {method === "trials" && (
                  <span className="flex shrink-0 flex-wrap items-center gap-1">
                    <span className="me-1 text-sm tabular-nums" aria-live="polite">
                      {w.trials(g.data.correct, tried)}
                    </span>
                    <Button size="lg" variant="ghost" className="btn-square" aria-label={w.takeBack(name)} disabled={!g.trialsTaken.length} onClick={() => takeBack(id)}>
                      <Undo2 aria-hidden />
                    </Button>
                    <Button size="lg" aria-label={w.oneIncorrect(name)} onClick={() => trial(id, "incorrect")}>
                      <X aria-hidden />
                      {w.incorrect}
                    </Button>
                    <Button size="lg" aria-label={w.oneCorrect(name)} onClick={() => trial(id, "correct")}>
                      <Check aria-hidden />
                      {w.correct}
                    </Button>
                  </span>
                )}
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
