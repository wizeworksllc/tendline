// Mileage for a visit (EXP-01, EXP-02, EXP-04). Each visit pays for the trip
// that arrived at it: from home for the day's first visit, or from the visit
// before. The agency's rules (Settings > Mileage) say whether the first trip
// counts and whether the person's usual commute comes off it. How the commute
// is set is open question Q-10; until it is answered, it is a number of miles
// per person, taken off the first trip from home.

import type { TripStart, VisitCostsLock } from "@tendline/contracts";

export interface TripRules {
  mileageStart: "home" | "first_visit";
  mileageDeductCommute: boolean;
  mileageFlagPercent: number;
}

/** Where a trip starts: the visit or facility session before it today (Q-29), else home, unless the agency counts from the first visit. */
export function tripStart(earlier: "visit" | "session" | null, rules: TripRules): TripStart {
  if (earlier) return earlier;
  return rules.mileageStart === "home" ? "home" : "none";
}

/** The commute to take off: only from the first trip from home, and never more than the trip. */
export function commuteOff(start: TripStart, roadMiles: number | null, commuteMiles: number, rules: TripRules): number {
  if (start !== "home" || !rules.mileageDeductCommute || roadMiles === null) return 0;
  return Math.min(commuteMiles, roadMiles);
}

const tenths = (n: number) => Math.round(n * 10) / 10;

/** The miles worked out for the trip, or null when the road distance isn't known. */
export function workedOutMiles(start: TripStart, roadMiles: number | null, commuteMiles: number, rules: TripRules): number | null {
  if (start === "none") return 0;
  if (roadMiles === null) return null;
  return tenths(Math.max(0, roadMiles - commuteOff(start, roadMiles, commuteMiles, rules)));
}

/**
 * EXP-02: an edit flags the visit when it moves the miles by more than the
 * agency's percent. Miles claimed where none could be worked out always flag.
 */
export function mileageEdited(calculated: number | null, claimed: number, rules: Pick<TripRules, "mileageFlagPercent">): boolean {
  if (calculated === null) return claimed > 0;
  if (calculated === 0) return claimed > 0;
  return (Math.abs(claimed - calculated) / calculated) * 100 > rules.mileageFlagPercent;
}

/** D-164: nobody changes the miles and expenses of a paid visit; once it is on an invoice only the office does. */
export const mayChangeCosts = (lock: VisitCostsLock | null, own: boolean): boolean => lock === null || (lock === "invoiced" && !own);

/** What the miles pay, in cents, at a rate in thousandths of a dollar a mile. */
export function mileageCents(miles: number, rateMills: number): number {
  return Math.round((miles * rateMills) / 10);
}
