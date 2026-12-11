// Billable units for a visit (AUTH-03). Until each Regional Center confirms its
// rule per service code (open question in regional-center-billing.md), a visit
// rounds to the nearest unit: whole 15-minute units, hours in quarters.
import type { ServiceUnit } from "@tendline/contracts";

/** Whole minutes from one instant to another. */
export function minutesBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 60_000);
}

/** The units a visit of `minutes` bills in `unit`. A day or a visit is one unit however long. */
export function unitsFor(minutes: number, unit: ServiceUnit): number {
  if (minutes <= 0) return 0;
  switch (unit) {
    case "15min":
      return Math.max(1, Math.round(minutes / 15));
    case "hour":
      return Math.max(0.25, Math.round(minutes / 15) / 4);
    case "day":
    case "visit":
      return 1;
  }
}
