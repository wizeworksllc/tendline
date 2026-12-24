"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { RowSearchBox } from "@/components/row-search";

type Choice = { value: string; label: string; count: number };

/** PLAT-07, D-147: the Services toolbar: Status, Regional Center and Kind, kept in the address, then the search by name or code. */
export function ServicesToolbar({ statuses, centers, kinds }: { statuses: Choice[]; centers: Choice[]; kinds: Choice[] }) {
  const { t } = useWords();
  const w = t.office.services;
  return (
    <IndexFilters
      path="/services"
      title={w.filtersTitle}
      filters={[
        { key: "status", label: w.status, place: "row", start: "active", options: statuses },
        { key: "center", label: t.office.centers.center, place: "wide", options: centers },
        { key: "kind", label: w.kind, place: "wide", options: kinds },
      ]}
    >
      <RowSearchBox label={w.search} />
    </IndexFilters>
  );
}
