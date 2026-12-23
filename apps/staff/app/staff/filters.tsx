"use client";

import { SearchInput } from "@wizeworks/silicaui-react";
import { STAFF_ROLES } from "@tendline/contracts";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { useStaffSearch } from "./staff-search";

type Choice = { value: string; label: string; count: number };

/**
 * STAFF-01, D-131: the row above the staff list, on the shared index toolbar. Status first (it starts on
 * Active), Show beside it on a wide screen (a credential lapsed or expiring), and Role in the Filters panel;
 * all three live in the address. Then the search box by name or email, whose words never reach the address,
 * and the Table/Cards switch.
 *
 * shows: the Show choices with their counts, empty on Inactive, where credentials are not tracked.
 */
export function StaffToolbar({ statuses, shows, exportHref, view }: { statuses: Choice[]; shows: Choice[]; exportHref: string | null; view: React.ReactNode }) {
  const { t: words, terms } = useWords();
  const t = words.visits.staff;
  const [q, setQ] = useStaffSearch();
  return (
    <IndexFilters
      path="/staff"
      title={t.filtersTitle}
      exportHref={exportHref}
      filters={[
        // Show's counts are the status's, so a new status starts it again.
        { key: "status", label: t.status, place: "row", start: "active", resets: ["attention"], options: statuses },
        ...(shows.length ? [{ key: "attention", label: t.show, place: "wide" as const, options: shows }] : []),
        { key: "role", label: t.role, place: "panel", options: [{ value: "", label: t.allRoles }, ...STAFF_ROLES.map((r) => ({ value: r, label: terms.staffRole[r] }))] },
      ]}
    >
      <SearchInput aria-label={t.search} placeholder={t.search} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
      {view}
    </IndexFilters>
  );
}
