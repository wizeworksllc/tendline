"use client";

import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";

/**
 * VISIT-01, D-131: the row above the visits list. Status first (it starts on All), then the consultant, both in
 * the row from a tablet; on a phone the consultant is in the Filters sheet. The period above keeps its place,
 * and a change here keeps it (it is in the address beside these).
 */
export function VisitListFilters({ statuses, staff }: { statuses: { value: string; label: string; count: number }[]; staff: { id: string; name: string }[] }) {
  const { t } = useWords();
  const w = t.visits.visits;
  return (
    <IndexFilters
      path="/visits/list"
      title={t.visits.list.filtersTitle}
      filters={[
        { key: "view", label: w.shown, place: "row", start: "all", options: statuses },
        { key: "staff", label: w.consultant, place: "row", options: [{ value: "", label: t.common.everyone }, ...staff.map((s) => ({ value: s.id, label: s.name }))] },
      ]}
    />
  );
}
