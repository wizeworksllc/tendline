"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Card, CardBody, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { BehaviorTally, MyVisitContext, VisitGoal } from "@tendline/contracts";
import { Check, CircleCheck, Minus, Plus, Timer, TimerOff, Undo2, X } from "@tendline/ui/icons";
import { saveBehavior, saveGoals } from "@/app/visits/[id]/actions";
import { useWords } from "@/components/lang";
import { sendOrQueue } from "@/lib/send-or-queue";
import { useAutosave, type Saving } from "@/lib/use-autosave";
import { addCount, addSeconds, addTrial, behaviorLast, behaviorValueText, countBehavior, goalLast, goalTarget, goalValueText, howLine, lasted, timeBehavior } from "@/lib/visit-record";
import { useBeforeEnd } from "./running-visit";

/** The device's clock as "14:05", for "Saved 2:05 PM". */
const clockNow = () => new Date().toTimeString().slice(0, 5);

const isBusy = (s: Saving) => s === "pending" || s === "saving";
/** One line for both saves: what failed first, then what waits, then what is on its way. */
const together = (a: Saving, b: Saving): Saving => (typeof a === "object" ? a : typeof b === "object" ? b : isBusy(a) || isBusy(b) ? "saving" : a === "queued" || b === "queued" ? "queued" : "saved");

export interface RecorderProps {
  visitId: string;
  client: string;
  goals: VisitGoal[];
  behaviors: BehaviorTally[];
  last: MyVisitContext["lastTime"];
}

/**
 * VISIT-21 (VISIT-08, GOAL-02): everything to record in the visit in one card:
 * correct and incorrect for trials, a timer for minutes, − and + for a count,
 * and both for a target behavior. One timer runs at a time. Only goals touched
 * in this visit are sent, so a goal not worked on draws no point on its chart.
 * The card reacts to its own width.
 *
 * `onDone`: after check-out, the same card to change what was recorded; it
 * starts with no timer running.
 */
export function Recorder({ visitId, client, goals: firstGoals, behaviors: firstBehaviors, last, onDone }: RecorderProps & { onDone?: () => void }) {
  const words = useWords();
  const { t, f } = words;
  const w = t.visit.record;
  const b = t.visit.behavior;
  const g = t.visit.goals;
  const goals = useAutosave(firstGoals, "goals", visitId, t.outbox.failed, (v) => {
    const items = v.filter((x) => x.taken).map((x) => x.data);
    return sendOrQueue(() => saveGoals(visitId, items), "goals", visitId, { items }, { client, what: g.what });
  });
  const behaviors = useAutosave(firstBehaviors, "behavior", visitId, t.outbox.failed, (items) =>
    sendOrQueue(() => saveBehavior(visitId, items), "behavior", visitId, { items }, { client, what: b.what }),
  );
  // Each trial tapped on this screen, so the last one can be taken back.
  const [tries, setTries] = useState<{ goal: string; kind: "correct" | "incorrect" }[]>([]);

  const onGoal = (id: string, change: (x: VisitGoal) => VisitGoal) => goals.change((all) => all.map((x) => (x.goal.id === id ? change(x) : x)));
  const onBehavior = (name: string, change: (x: BehaviorTally) => BehaviorTally) => behaviors.change((all) => all.map((x) => (x.behavior === name ? change(x) : x)));
  function tryOf(goal: string, kind: "correct" | "incorrect") {
    setTries((all) => [...all, { goal, kind }]);
    onGoal(goal, (x) => addTrial(x, kind, 1));
  }
  function takeBack(goal: string) {
    const at = tries.findLastIndex((x) => x.goal === goal);
    if (at < 0) return;
    onGoal(goal, (x) => addTrial(x, tries[at]!.kind, -1));
    setTries((all) => all.filter((_, i) => i !== at));
  }

  // The timer adds its seconds when it stops. Its line is the goal's id or the behavior's place.
  const add = (line: string, seconds: number) => {
    const behavior = line.startsWith("b") ? firstBehaviors[Number(line.slice(1))] : undefined;
    if (behavior) onBehavior(behavior.behavior, (x) => timeBehavior(x, seconds));
    else onGoal(line, (x) => addSeconds(x, seconds));
  };
  const isLine = (line: string) => (line.startsWith("b") && firstBehaviors[Number(line.slice(1))] !== undefined) || firstGoals.some((x) => x.goal.id === line && x.goal.method === "duration");
  const timer = useOneTimer(visitId, !onDone, isLine, add);

  const saveAll = async () => {
    timer.stop();
    return (await Promise.all([goals.flush(), behaviors.flush()])).every(Boolean);
  };
  useBeforeEnd("record", saveAll);

  const saving = together(goals.saving, behaviors.saving);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const changed = useRef(false);
  useEffect(() => {
    if (saving !== "saved") changed.current = true;
    else if (changed.current) setSavedAt(clockNow());
  }, [saving]);
  const taken = goals.value.some((x) => x.taken) || behaviors.value.some((x) => x.count || x.seconds);
  const status = saving === "queued" ? b.waitingToSend : typeof saving === "object" ? b.notSaved : saving === "saved" ? (savedAt ? w.savedAt(f.clock(savedAt)) : taken ? b.saved : "") : b.saving;

  return (
    <Card className="@container">
      <CardBody className="gap-1">
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Heading level={2} size={6}>{w.title}</Heading>
          <span role="status" className={`flex items-center gap-1.5 text-sm ${typeof saving === "object" ? "text-error" : "text-secondary"}`}>
            {saving === "saved" && status && <CircleCheck aria-hidden className="size-4 text-success" />}
            {status}
          </span>
        </div>
        <List>
          {goals.value.map((x) => {
            const { id, name, method } = x.goal;
            const on = timer.line === id;
            const value = on ? lasted(x.data.seconds + timer.seconds) : goalValueText(x, words);
            return (
              <Line key={id} name={name} how={howLine(goalTarget(x.goal, words), goalLast(x, last, words), words)} value={value} none={w.notRecorded} ticking={on}>
                {method === "trials" ? (
                  <>
                    <Button size="lg" className="btn-square" aria-label={g.takeBack(name)} title={g.takeBack(name)} disabled={!tries.some((y) => y.goal === id)} onClick={() => takeBack(id)}>
                      <Undo2 aria-hidden />
                    </Button>
                    <Button size="lg" className={TRY} aria-label={g.oneIncorrect(name)} onClick={() => tryOf(id, "incorrect")}>
                      <X aria-hidden className="@max-[21rem]:hidden" />
                      {g.incorrect}
                    </Button>
                    <Button size="lg" className={TRY} aria-label={g.oneCorrect(name)} onClick={() => tryOf(id, "correct")}>
                      <Check aria-hidden className="@max-[21rem]:hidden" />
                      {g.correct}
                    </Button>
                  </>
                ) : method === "duration" ? (
                  <Button size="lg" className={WIDE} variant={on ? "soft" : undefined} color={on ? "primary" : undefined} aria-label={`${on ? w.stop : w.start}: ${name}`} onClick={() => timer.toggle(id)}>
                    {on ? <TimerOff aria-hidden /> : <Timer aria-hidden />}
                    {on ? w.stop : w.start}
                  </Button>
                ) : (
                  <Counter name={name} count={x.data.count} step={(by) => onGoal(id, (y) => addCount(y, by))} />
                )}
              </Line>
            );
          })}
          {behaviors.value.map((x, i) => {
            const line = `b${i}`;
            const on = timer.line === line;
            const label = on ? w.stopTiming(x.behavior) : w.timeIt(x.behavior);
            return (
              <Line
                key={x.behavior}
                name={x.behavior}
                how={howLine(w.countEach, behaviorLast(x.behavior, last, words), words)}
                value={behaviorValueText(on ? { ...x, seconds: x.seconds + timer.seconds } : x, words)}
                none={w.notRecorded}
                ticking={on}
              >
                <Counter name={x.behavior} count={x.count} step={(by) => onBehavior(x.behavior, (y) => countBehavior(y, by))} />
                <Button size="lg" className="btn-square" variant={on ? "soft" : undefined} color={on ? "primary" : undefined} aria-label={label} title={label} onClick={() => timer.toggle(line)}>
                  {on ? <TimerOff aria-hidden /> : <Timer aria-hidden />}
                </Button>
              </Line>
            );
          })}
        </List>
        {typeof saving === "object" && (
          <PageNote role="alert" color="error">
            {saving.error}
          </PageNote>
        )}
        {onDone && (
          <Button
            className="mt-1 self-start"
            disabled={isBusy(saving)}
            onClick={async () => {
              if (await saveAll()) onDone();
            }}
          >
            {w.finish}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

const WIDE = "min-w-0 flex-1 px-3 text-base";
/** Two words side by side: in the narrowest card, a tablet's side column, the words alone. */
const TRY = "min-w-0 flex-1 px-1 text-base";

/** One thing to record. Narrow: the name and value on a line, the buttons under them, full width. From 36rem of card: all on one line. */
function Line({ name, how, value, none, ticking, children }: { name: string; how: string; value: string | null; none: string; ticking: boolean; children: ReactNode }) {
  return (
    <ListRow className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0 px-0 py-3.5 @xl:grid-cols-[minmax(0,1fr)_auto_20.5rem]">
      <span className="self-start font-semibold @xl:self-end">{name}</span>
      <output aria-label={name} aria-live={ticking ? "off" : "polite"} className="max-w-40 self-start text-end font-semibold tabular-nums @xl:row-span-2 @xl:self-center">
        {value === null ? <span className="font-normal text-secondary">{none}</span> : <span className="@xl:text-lg">{value}</span>}
      </output>
      <span className="col-span-2 text-sm text-secondary @xl:col-span-1 @xl:col-start-1 @xl:row-start-2 @xl:self-start">{how}</span>
      <span className="col-span-2 flex gap-2 pt-2.5 @xl:col-span-1 @xl:col-start-3 @xl:row-span-2 @xl:row-start-1 @xl:pt-0">{children}</span>
    </ListRow>
  );
}

/** − and +, with the one used most the widest. */
function Counter({ name, count, step }: { name: string; count: number; step: (by: 1 | -1) => void }) {
  const { t } = useWords();
  const w = t.visit.behavior;
  return (
    <>
      <Button size="lg" className={WIDE} aria-label={w.oneFewer(name)} disabled={count === 0} onClick={() => step(-1)}>
        <Minus aria-hidden />
      </Button>
      <Button size="lg" className="min-w-0 flex-2 px-3" aria-label={w.oneMore(name)} onClick={() => step(1)}>
        <Plus aria-hidden />
      </Button>
    </>
  );
}

/**
 * One running timer at a time. It is kept on the phone, so a reload or a tab
 * the phone closed in the background goes on timing. Only the line's id or
 * place is kept, never its name. Off (`keep` false), it starts empty and
 * forgets one left from the visit.
 */
function useOneTimer(visitId: string, keep: boolean, isLine: (line: string) => boolean, add: (line: string, seconds: number) => void) {
  const key = `tendline:visit-timer:${visitId}`;
  const [timing, setTiming] = useState<{ line: string; since: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const latest = useRef(timing);

  function set(next: { line: string; since: number } | null) {
    latest.current = next;
    setTiming(next);
    setNow(Date.now());
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch (e) {
      // Storage turned off or full: a DOMException. The timer still runs on this screen.
      if (!(e instanceof DOMException)) throw e;
    }
  }

  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? "null") as { line: string; since: number } | null;
      if (keep && kept && kept.since <= Date.now() && isLine(kept.line)) {
        latest.current = kept;
        setTiming(kept);
      } else localStorage.removeItem(key);
    } catch (e) {
      // Storage turned off (a DOMException) or a kept value that is not ours (a SyntaxError): the timer lives only on this screen.
      if (!(e instanceof DOMException || e instanceof SyntaxError)) throw e;
    }
  });

  // The running timer ticks once a second.
  useEffect(() => {
    if (!timing) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timing]);

  function stop() {
    const was = latest.current;
    if (!was) return;
    set(null);
    add(was.line, Math.round((Date.now() - was.since) / 1000));
  }
  return {
    line: timing?.line ?? null,
    seconds: timing ? Math.max(0, Math.round((now - timing.since) / 1000)) : 0,
    stop,
    /** Stopping adds the time; starting another line stops the one running. */
    toggle(line: string) {
      const same = latest.current?.line === line;
      stop();
      if (!same) set({ line, since: Date.now() });
    },
  };
}
