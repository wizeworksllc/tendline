// Names as the consultant app shows them. Times, days and amounts are in the
// person's language: fieldFormat() in @tendline/i18n, through getWords() or useWords().
import type { VisitSummary } from "@tendline/contracts";

/** "Adrian S.": the first name and the last initial, as on every phone screen. */
export const clientName = (c: Pick<VisitSummary["client"], "firstName" | "lastName">) => `${c.firstName} ${c.lastName.slice(0, 1)}.`;

/** "Adrian Solis": on the crisis line only, where the wrong Adrian S. means the wrong plan (D-97). */
export const fullName = (c: Pick<VisitSummary["client"], "firstName" | "lastName">) => `${c.firstName} ${c.lastName}`;

/** A full name as it comes from the API ("Adrian Santos"), named as every phone screen names a client: "Adrian S.". */
export function shortName(full: string): string {
  const [firstName, ...rest] = full.split(" ");
  return rest.length ? clientName({ firstName: firstName!, lastName: rest.join(" ") }) : full;
}
