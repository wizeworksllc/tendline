// D-161: where a goal stands, said the same way in every app. Worked out from
// its target and its last values; nobody types it.
import type { Goal } from "./index.ts";

export const GOAL_STANDINGS = ["behind", "new", "on_track", "met"] as const;
export type GoalStanding = (typeof GOAL_STANDINGS)[number];

/** The values it reads: the last few, as the small line in a goal's row shows. */
export const GOAL_STANDING_VISITS = 8;

/**
 * met: the goal is met. on_track: the last value reaches the target, or is nearer to it than the first of the last
 * few. behind: neither. new: not measured, or measured once and short of the target. points: oldest first.
 */
export function goalStanding(goal: Pick<Goal, "target" | "direction"> & { status: string; points: readonly { value: number }[] }): GoalStanding {
  if (goal.status === "met") return "met";
  const last = goal.points.slice(-GOAL_STANDING_VISITS);
  const now = last.at(-1);
  if (!now) return "new";
  const short = (value: number) => Math.max(0, goal.direction === "at_least" ? goal.target - value : value - goal.target);
  if (short(now.value) === 0) return "on_track";
  if (last.length === 1) return "new";
  return short(now.value) < short(last[0]!.value) ? "on_track" : "behind";
}
