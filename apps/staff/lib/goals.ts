// GOAL-01, GOAL-04: how a goal and its values show.
import type { Goal } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";

/** A value with its unit and a goal's state in words, the same in the staff app, the portal and the chart. */
export { goalState, goalValue } from "@tendline/ui/goal-value";

/** Met and reached are good news; paused waits; an active goal not reached yet is plain. */
export function goalTone(g: Pick<Goal, "status"> & { reached: boolean }): Tone {
  if (g.status === "met") return "ok";
  if (g.status === "paused") return "waiting";
  return g.reached ? "ok" : "muted";
}
