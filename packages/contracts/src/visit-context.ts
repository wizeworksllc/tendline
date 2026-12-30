// VISIT-21 (D-94): what the consultant's visit screen shows around the visit.
import type { BehaviorTally, ContactRelationship, Language, LocalTime, UnitsPeriod, VisitStatus } from "./index.ts";

/** Someone to ring from the visit. Nobody without a phone is listed. */
export type VisitCall =
  | { kind: "facility" | "bcba"; name: string; phone: string }
  /** A contact the reader may see (VISIT-15). */
  | { kind: "contact"; name: string; phone: string; relationship: ContactRelationship; detail: string | null; language: Language };

/** The newest submitted note about the person from before this visit, whoever wrote it (VISIT-20). */
export interface LastNote {
  noteId: string;
  /** Null for a note with no visit (D-128). */
  visitId: string | null;
  /** When the visit started, or when the note was submitted for one with no visit. */
  start: LocalTime;
  /** Null for a note with no visit. */
  status: VisitStatus | null;
  staff: string;
  /** Check-in to check-out; null when that visit has no times or there is no visit. */
  minutes: number | null;
  /** The start of its longest written answer; null when it has none. */
  words: string | null;
  /** How many submitted notes there are about the person. */
  total: number;
}
/** The most of a note's words the visit screen gets. The note itself has the rest. */
export const LAST_NOTE_WORDS = 400;

/** A point on the map and how far from it still counts; null takes the agency's own limit. */
export interface CheckPoint {
  lat: number;
  lng: number;
  radiusMeters: number | null;
}
/**
 * VISIT-22: what the location is checked against, so the phone can say "You are
 * at the right place" before check-in, with no signal too. Only sent before
 * check-in. The phone keeps none of it, and the server still decides.
 */
export interface PlaceCheck {
  /** The client's home, or the facility; null when it is not on the map. */
  address: CheckPoint | null;
  /** The client's saved community places; none at a facility. */
  places: CheckPoint[];
  radiusMeters: number;
}

export interface MyVisitContext {
  /** Where to go; null once the visit is over, in the community, and when there is none on file. A client's address never goes to a map app. */
  address: { line: string; city: string | null } | null;
  /** The client moved after this person last checked in with them (as on Today). Only before a home visit. */
  newAddress: boolean;
  /** The client's final plan with crisis steps; null when there is none. */
  crisisPlanId: string | null;
  /** On the visit's authorization, never below 0: in the visit's month when they are for each month (D-177). */
  unitsLeft: number;
  unitsPeriod: UnitsPeriod;
  /** GOAL-03, VISIT-08: each goal's value and each behavior's tally from the newest earlier visit that has one. */
  lastTime: { goals: { goalId: string; value: number }[]; behaviors: BehaviorTally[] };
  lastNote: LastNote | null;
  calls: VisitCall[];
}
