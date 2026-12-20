// VISIT-21: what there is to record in a visit, goals and target behaviors in
// one list, and how each line reads. Pure, so the tests check it without a page.
import { BEHAVIOR_MAX_COUNT, BEHAVIOR_MAX_SECONDS, GOAL_MAX_COUNT, GOAL_MAX_SECONDS, type BehaviorTally, type Goal, type MyVisitContext, type VisitGoal } from "@tendline/contracts";
import type { FieldFormat, FieldWords } from "@tendline/i18n";

type LastTime = MyVisitContext["lastTime"];
interface Words {
  t: FieldWords;
  f: FieldFormat;
}

/** "45 s", "2 min 05 s", "1 h 02 min". */
export function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ${String(seconds % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** A goal's value with its unit: "60%", "3 min", "4 times", "2.5 an hour". */
export function goalAmount(method: Goal["method"], value: number, { t, f }: Words): string {
  const w = t.visit.record;
  const n = f.number(value, 1);
  if (method === "trials") return `${n}%`;
  return method === "duration" ? w.minutes(n) : method === "rate" ? w.anHour(n) : w.times(n);
}

const behaviorAmount = (b: BehaviorTally, { t, f }: Words) =>
  [(b.count > 0 || b.seconds === 0) && t.visit.record.times(f.number(b.count)), b.seconds > 0 && lasted(b.seconds)].filter(Boolean).join(", ");

/** "Target 80% correct", "At most 4 times". */
export function goalTarget({ method, target, direction }: VisitGoal["goal"], words: Words): string {
  const w = words.t.visit.record;
  return w.target(method === "trials" ? w.correct(words.f.number(target, 1)) : goalAmount(method, target, words), direction === "at_most");
}

/** What a goal came to last time, or null when it has no earlier value. */
export function goalLast(g: VisitGoal, last: LastTime, words: Words): string | null {
  const v = last.goals.find((x) => x.goalId === g.goal.id);
  return v ? goalAmount(g.goal.method, v.value, words) : null;
}
export function behaviorLast(name: string, last: LastTime, words: Words): string | null {
  const b = last.behaviors.find((x) => x.behavior === name);
  return b ? behaviorAmount(b, words) : null;
}

/** "Target 80% correct. Last time 60%." */
export const howLine = (how: string, last: string | null, { t }: Words) => [how, last && t.visit.record.last(last)].filter(Boolean).map((x) => `${x}.`).join(" ");

/** What is recorded for a goal, or null while nothing is. */
export function goalValueText({ goal, data, taken }: VisitGoal, { t, f }: Words): string | null {
  if (!taken) return null;
  if (goal.method === "trials") return t.visit.goals.trials(data.correct, data.correct + data.incorrect);
  return goal.method === "duration" ? lasted(data.seconds) : t.visit.record.times(f.number(data.count));
}
export const behaviorValueText = behaviorAmount;

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

export const addCount = (g: VisitGoal, by: number): VisitGoal => ({ ...g, taken: true, data: { ...g.data, count: clamp(g.data.count + by, GOAL_MAX_COUNT) } });
export const addTrial = (g: VisitGoal, kind: "correct" | "incorrect", by: 1 | -1): VisitGoal => ({ ...g, taken: true, data: { ...g.data, [kind]: clamp(g.data[kind] + by, GOAL_MAX_COUNT) } });
export const addSeconds = (g: VisitGoal, seconds: number): VisitGoal => ({ ...g, taken: true, data: { ...g.data, seconds: clamp(g.data.seconds + seconds, GOAL_MAX_SECONDS) } });
export const countBehavior = (b: BehaviorTally, by: number): BehaviorTally => ({ ...b, count: clamp(b.count + by, BEHAVIOR_MAX_COUNT) });
export const timeBehavior = (b: BehaviorTally, seconds: number): BehaviorTally => ({ ...b, seconds: clamp(b.seconds + seconds, BEHAVIOR_MAX_SECONDS) });
