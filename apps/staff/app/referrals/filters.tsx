"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { ReferralSearchBox } from "./referrals-table";

type Choice = { value: string; label: string; count: number };

/**
 * REF-04, REF-05, D-131: the row above the referral list, on the shared index toolbar. Status first (it starts
 * on Open), then, on Open, the answer time (DASH-02's late first answers) beside it on a wide screen. Then the
 * search box, whose words never reach the address (a name in a URL is PHI), and the Table/Cards switch.
 *
 * late: how many first answers are late now, or null when the list is not of open referrals.
 */
export function ReferralToolbar({ statuses, late, view }: { statuses: Choice[]; late: number | null; view: React.ReactNode }) {
  const w = useWords().t.clients.referrals;
  return (
    <IndexFilters
      path="/referrals"
      title={w.filtersTitle}
      filters={[
        // A new status takes the answer time off: only open referrals have one.
        { key: "status", label: w.statusTabs, place: "row", start: "open", resets: ["due"], options: statuses },
        ...(late === null
          ? []
          : [{ key: "due", label: w.dueFilter, place: "wide" as const, options: [{ value: "", label: w.anyDue }, { value: "late", label: w.lateDue, count: late }] }]),
      ]}
    >
      <ReferralSearchBox />
      {view}
    </IndexFilters>
  );
}
