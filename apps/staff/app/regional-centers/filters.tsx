"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { RowSearchBox } from "@/components/row-search";

type Choice = { value: string; label: string; count: number };

/**
 * PLAT-07, D-131: the row above the Regional Centers, on the shared index toolbar. Status is the one filter:
 * a select with its counts that starts on In use, kept in the address. Then the search by name or county,
 * which filters the rows in the browser. Centers have no photo, so there is no Cards view.
 */
export function CentersToolbar({ statuses }: { statuses: Choice[] }) {
  const { t } = useWords();
  const w = t.office.centers;
  return (
    <IndexFilters path="/regional-centers" title={w.filtersTitle} filters={[{ key: "status", label: w.status, place: "row", start: "active", options: statuses }]}>
      <RowSearchBox label={w.search} />
    </IndexFilters>
  );
}
