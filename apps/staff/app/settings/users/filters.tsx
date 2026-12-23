"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { RowSearchBox } from "@/components/row-search";

type Choice = { value: string; label: string; count?: number };

/**
 * PLAT-01, PORTAL-01, D-131: the row above Settings › Users, on the shared index toolbar. Show is the one
 * filter, a select that starts on People: staff accounts, portal users or what each role can do. Then the
 * search, which filters the people in the browser (no name goes in the address), and the Table/Cards switch.
 * search: false on Roles, which is no list of people; view: null where there are no cards.
 */
export function UsersToolbar({ shows, search, view }: { shows: Choice[]; search: boolean; view: React.ReactNode }) {
  const { t } = useWords();
  const w = t.settings.users;
  return (
    <IndexFilters path="/settings/users" title={w.filtersTitle} filters={[{ key: "show", label: w.show, place: "row", start: "people", options: shows }]}>
      {search && <RowSearchBox label={w.searchPeople} />}
      {view}
    </IndexFilters>
  );
}
