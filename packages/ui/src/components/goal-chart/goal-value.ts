// GOAL-04, GOAL-06: how a goal's value prints, the same in the staff app, the
// portal and the chart. Kept out of the chart's client module so a server page can call it.
import type { GoalMethod } from "@tendline/contracts";
import type { Terms } from "@tendline/i18n";

/** A value with its unit: "80%", "12.5 min", "3.2/h", "4". */
export const goalValue = (value: number, method: GoalMethod, terms: Pick<Terms, "goalUnit">) =>
  `${Number.isInteger(value) ? value : value.toFixed(1)}${terms.goalUnit[method]}`;
