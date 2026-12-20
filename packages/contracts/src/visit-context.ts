// VISIT-21 (D-94): what the consultant's visit screen shows around the visit.
import type { BehaviorTally, ContactRelationship, Language, LocalTime, VisitStatus } from "./index.ts";

/** Someone to ring from the visit. Nobody without a phone is listed. */
export type VisitCall =
  | { kind: "facility" | "bcba"; name: string; phone: string }
  /** A contact the reader may see (VISIT-15). */
  | { kind: "contact"; name: string; phone: string; relationship: ContactRelationship; detail: string | null; language: Language };

/** The newest signed note about the person from before this visit, whoever wrote it (VISIT-20). */
export interface LastNote {
  visitId: string;
  start: LocalTime;
  status: VisitStatus;
  staff: string;
  /** Check-in to check-out; null when that visit has no times. */
  minutes: number | null;
  /** The start of its longest written answer; null when it has none. */
  words: string | null;
  /** How many signed notes there are about the person. */
  total: number;
}
/** The most of a note's words the visit screen gets. The note itself has the rest. */
export const LAST_NOTE_WORDS = 400;

export interface MyVisitContext {
  /** Where to go; null once the visit is over, in the community, and when there is none on file. A client's address never goes to a map app. */
  address: { line: string; city: string | null } | null;
  /** The client's final plan with crisis steps; null when there is none. */
  crisisPlanId: string | null;
  /** On the visit's authorization, never below 0. */
  unitsLeft: number;
  /** GOAL-03, VISIT-08: each goal's value and each behavior's tally from the newest earlier visit that has one. */
  lastTime: { goals: { goalId: string; value: number }[]; behaviors: BehaviorTally[] };
  lastNote: LastNote | null;
  calls: VisitCall[];
}
