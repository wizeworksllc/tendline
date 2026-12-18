// GOAL-01, GOAL-04: how a goal and its values show.
import type { Goal, GoalMethod } from "@tendline/contracts";
import type { Terms } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

/** A value with its unit: "80%", "12.5 min", "3.2/h", "4". */
export const goalValue = (value: number, method: GoalMethod, terms: Pick<Terms, "goalUnit">) =>
  `${Number.isInteger(value) ? value : value.toFixed(1)}${terms.goalUnit[method]}`;

/** Met and reached are good news; paused waits; an active goal not reached yet is plain. */
export function goalTone(g: Pick<Goal, "status"> & { reached: boolean }): Tone {
  if (g.status === "met") return "ok";
  if (g.status === "paused") return "waiting";
  return g.reached ? "ok" : "muted";
}
