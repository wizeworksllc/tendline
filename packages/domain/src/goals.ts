// GOAL-03 (D-72): a visit's value for a goal, worked out from the raw numbers
// taken during it. Stored data is the raw numbers; this is the one place that
// turns them into what a chart draws, the API and the PDF alike.
import type { GoalData, GoalDirection, GoalMethod } from "@tendline/contracts";

const tenths = (n: number) => Math.round(n * 10) / 10;

/**
 * Count: times it happened. Rate: times per hour of the visit. Duration: minutes
 * in all. Trials: percent correct. Null when there is nothing to work it out from:
 * no trials, or a rate for a visit with no minutes.
 */
export function goalValue(method: GoalMethod, data: Omit<GoalData, "goalId">, visitMinutes: number | null): { value: number; of: number | null } | null {
  switch (method) {
    case "count":
      return { value: data.count, of: null };
    case "rate":
      return visitMinutes && visitMinutes > 0 ? { value: tenths((data.count * 60) / visitMinutes), of: visitMinutes } : null;
    case "duration":
      return { value: tenths(data.seconds / 60), of: null };
    case "trials": {
      const all = data.correct + data.incorrect;
      return all ? { value: tenths((data.correct / all) * 100), of: all } : null;
    }
  }
}

/** A value at the target: reaching it for an "at least" goal, staying at or under it for an "at most" one. */
export const atTarget = (value: number, target: number, direction: GoalDirection) => (direction === "at_least" ? value >= target : value <= target);

/** The last `metAfter` values, in visit order, all at the target. */
export function targetReached(values: readonly number[], target: number, direction: GoalDirection, metAfter: number): boolean {
  if (values.length < metAfter) return false;
  return values.slice(-metAfter).every((v) => atTarget(v, target, direction));
}
