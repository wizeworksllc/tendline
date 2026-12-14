// A check-in flag as the consultant reads it on the visit screen (VISIT-04,
// VISIT-05, PLAT-08): with the number that explains it, so "away" says how far
// and "off schedule" says late or early against the booking.
import type { LocalTime, VisitFlag } from "@tendline/contracts";
import type { FieldFormat, FieldWords, Terms } from "@tendline/i18n";

export function flagLine(flag: VisitFlag, booked: LocalTime, w: { t: FieldWords; terms: Terms; f: FieldFormat }): string {
  const { t, terms, f } = w;
  switch (flag.code) {
    case "OUTSIDE_RADIUS":
      return flag.meters ? t.visit.away(f.distance(flag.meters)) : terms.visitFlag.OUTSIDE_RADIUS;
    case "OFF_SCHEDULE":
      // The same words as a late visit on Today.
      if (!flag.minutes) return terms.visitFlag.OFF_SCHEDULE;
      return flag.minutes > 0 ? t.home.late(f.clock(booked.time)) : t.visit.early(f.clock(booked.time));
    default:
      return terms.visitFlag[flag.code];
  }
}
