import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { ReferralSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";

/** D-159: what the referrals can be sorted by, for the table's column names and a phone's Sort. */
export function referralColumns(t: StaffWords): Record<ReferralSort, SortColumn<ReferralSort>> {
  const w = t.clients.referrals;
  return {
    person: { key: "person", label: w.person, holds: "text" },
    step: { key: "step", label: w.nextStep, holds: "status" },
    due: { key: "due", label: w.due, holds: "date" },
    came: { key: "came", label: w.cameIn, holds: "date" },
    coordinator: { key: "coordinator", label: w.coordinatorShort, holds: "text" },
  };
}

/** REF-04, REF-05, D-131: the status, which starts on Open, and there the late next steps only. late: null when the list is not of open referrals. */
export function referralFilters(t: StaffWords, { statuses, late }: { statuses: { value: string; label: string; count: number }[]; late: number | null }): IndexFilter[] {
  const w = t.clients.referrals;
  return [
    { key: "status", label: w.statusTabs, icon: "status", start: "open", resets: ["due"], options: statuses },
    ...(late === null ? [] : [{ key: "due", label: w.dueFilter, icon: "show" as const, options: [{ value: "", label: w.anyDue }, { value: "late", label: w.lateDue, count: late }] }]),
  ];
}
