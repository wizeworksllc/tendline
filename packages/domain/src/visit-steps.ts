import type { VisitDetail, VisitStage, VisitStep } from "@tendline/contracts";
import { visitStage } from "./visit-stage.ts";

/** done: it happened. next: what the visit waits for; amber when someone has to act on it (late, sent back). */
export interface VisitStepState {
  step: VisitStep;
  state: "done" | "next" | "later";
  /** The step the visit stands on: the last one done. */
  here: boolean;
  attention: boolean;
}

const CHECKED: VisitStep[] = ["booked", "checked_in", "checked_out"];
/** How many steps of the full line are behind a visit. */
const BEHIND: Partial<Record<VisitStage, number>> = { booked: 1, late: 1, now: 2, log: 3, sent_back: 3, review: 4, approved: 5, billed: 6 };

/**
 * D-169: the steps of one visit, from booked to billed. Typed times stand in for the first three (VISIT-30). Billing is the
 * office's work, so the consultant's line ends at Approved. Empty for a visit that did not happen.
 */
export function visitSteps(v: Pick<VisitDetail, "status" | "late" | "checkOut" | "checkInMethod">, { billing }: { billing: boolean }): VisitStepState[] {
  const stage = visitStage(v);
  const behind = BEHIND[stage];
  if (behind === undefined) return [];
  const typed = v.checkInMethod === "typed";
  const steps: VisitStep[] = [...(typed ? (["typed"] as VisitStep[]) : CHECKED), "submitted", "approved", ...(billing ? (["billed"] as VisitStep[]) : [])];
  const done = Math.min(steps.length, typed ? behind - 2 : behind);
  return steps.map((step, i) => ({
    step,
    state: i < done ? "done" : i === done ? "next" : "later",
    here: i === done - 1,
    attention: i === done && (stage === "late" || stage === "sent_back"),
  }));
}
