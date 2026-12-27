import type { TimeOffSort } from "@tendline/contracts";
import { hoursWords, type Lang } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-159: what time off can be sorted by, for the tables' column names and a phone's Sort. */
export function timeOffColumns(lang: Lang): Record<TimeOffSort, SortColumn<TimeOffSort>> {
  const w = hoursWords(lang).off;
  return {
    person: { key: "person", label: w.person, holds: "text" },
    days: { key: "days", label: w.days, holds: "date" },
    kind: { key: "kind", label: w.kind, holds: "text" },
    hours: { key: "hours", label: w.hours, holds: "number" },
    status: { key: "status", label: w.status, holds: "status" },
  };
}
