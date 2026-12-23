"use client";

import { hoursWords } from "@tendline/i18n";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";

/**
 * PTO-02, D-131: the Requests part's one filter, Status, which starts on Waiting. The part itself stays in the
 * address (`?view=requests`), so a change of status keeps it.
 */
export function TimeOffFilters({ statuses }: { statuses: { value: string; label: string; count: number }[] }) {
  const w = hoursWords(useWords().lang).off;
  return <IndexFilters path="/time-off" title={w.filtersTitle} filters={[{ key: "status", label: w.status, place: "row", start: "waiting", options: statuses }]} />;
}
