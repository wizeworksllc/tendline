import type { CrisisCallSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-159: what the crisis calls can be sorted by, for the table's column names and a phone's Sort. */
export function callColumns(t: StaffWords): Record<CrisisCallSort, SortColumn<CrisisCallSort>> {
  const w = t.office.crisis.calls;
  return {
    received: { key: "received", label: w.received, holds: "date" },
    client: { key: "client", label: w.client, holds: "text" },
    caller: { key: "caller", label: w.caller, holds: "text" },
    outcome: { key: "outcome", label: w.outcome, holds: "text" },
    taker: { key: "taker", label: w.takenBy, holds: "text" },
    follow: { key: "follow", label: w.followUp, holds: "status" },
  };
}
