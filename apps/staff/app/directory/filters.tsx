"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { RowSearchBox } from "@/components/row-search";

/**
 * STAFF-07, D-131: the row above the directory, on the shared index toolbar. Region is the one filter (when
 * staff work in more than one), and it lives in the address. The search by name, title or email filters the
 * rows in the browser, so a colleague's name never goes in a URL. Then the Table/Cards switch.
 */
export function DirectoryToolbar({ regions, view }: { regions: string[]; view: React.ReactNode }) {
  const { t } = useWords();
  const w = t.people.directory;
  return (
    <IndexFilters
      path="/directory"
      title={w.filtersTitle}
      filters={regions.length > 1 ? [{ key: "region", label: w.region, place: "row", options: [{ value: "", label: w.allRegions }, ...regions.map((r) => ({ value: r, label: r }))] }] : []}
    >
      <RowSearchBox label={w.search} />
      {view}
    </IndexFilters>
  );
}
