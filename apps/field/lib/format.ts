// Names as the consultant app shows them. Times, days and amounts are in the
// person's language: fieldFormat() in @tendline/i18n, through getWords() or useWords().
import type { LocalTime, VisitSummary } from "@tendline/contracts";
import type { FieldFormat } from "@tendline/i18n";

/** "Adrian S.": the first name and the last initial, as on every phone screen. */
export const clientName = (c: Pick<VisitSummary["client"], "firstName" | "lastName">) => `${c.firstName} ${c.lastName.slice(0, 1)}.`;

/** A time on two lines, its day first: "Today" and "10:30 AM", "Thu, Dec 17" and "8:45 AM". */
export function dayAndTime(at: LocalTime, today: string, f: Pick<FieldFormat, "clock" | "dayTime" | "label">): { day: string; time: string } {
  const time = f.clock(at.time);
  return { day: f.label(f.dayTime(at, today)).slice(0, -`, ${time}`.length), time };
}

/** "Adrian Solis": on the crisis line only, where the wrong Adrian S. means the wrong plan (D-97). */
export const fullName = (c: Pick<VisitSummary["client"], "firstName" | "lastName">) => `${c.firstName} ${c.lastName}`;

/** A full name as it comes from the API ("Adrian Santos"), named as every phone screen names a client: "Adrian S.". */
export function shortName(full: string): string {
  const [firstName, ...rest] = full.split(" ");
  return rest.length ? clientName({ firstName: firstName!, lastName: rest.join(" ") }) : full;
}
