import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

export const CENTER_SORTS = ["name", "clients", "ending", "assigned", "invoice"] as const; // slop-ok: the columns of this one table
export type CenterSort = (typeof CENTER_SORTS)[number];
export const CENTER_SORT_START = "name";

/** D-159: what the Regional Centers can be sorted by. invoice: "November invoice". */
export function centerColumns(t: StaffWords, invoice: string): Record<CenterSort, SortColumn<CenterSort>> {
  const w = t.office.centers;
  return {
    name: { key: "name", label: w.center, holds: "text" },
    clients: { key: "clients", label: w.individuals, holds: "number" },
    ending: { key: "ending", label: w.endingSoon, holds: "number" },
    assigned: { key: "assigned", label: w.assigned, holds: "text" },
    invoice: { key: "invoice", label: invoice, holds: "number" },
  };
}
