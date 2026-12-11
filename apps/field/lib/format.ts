// Names as the consultant app shows them. Times, days and amounts are in the
// person's language: fieldFormat() in @tendline/i18n, through getWords() or useWords().
import type { VisitSummary } from "@tendline/contracts";

/** "Adrian S.": the first name and the last initial, as on every phone screen. */
export const clientName = (c: Pick<VisitSummary["client"], "firstName" | "lastName">) => `${c.firstName} ${c.lastName.slice(0, 1)}.`;
