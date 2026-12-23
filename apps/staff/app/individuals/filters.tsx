"use client";

import { SearchInput } from "@wizeworks/silicaui-react";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { useClientSearch } from "./client-search";

type Center = { id: string; label: string };
type Bcba = { id: string; name: string };
type Choice = { value: string; label: string; count: number };

/**
 * CLIENT-01, D-131: the row above the list, on the shared index toolbar. Status first (it starts on Active),
 * Show beside it on a wide screen, and Regional Center, BCBA and sort in the Filters panel. Then the search
 * box, whose words never reach the address (a client's name in a URL is PHI), and the Table/Cards switch.
 *
 * bcbas: every BCBA, for someone who sees every client; mine: the reader is a BCBA, so "My caseload" is offered.
 * With neither, there is no BCBA picker. shows: the Show choices with their counts, empty when they mean nothing.
 */
export function ClientToolbar({
  statuses,
  shows,
  centers,
  bcbas,
  mine,
  exportHref,
  view,
}: {
  statuses: Choice[];
  shows: Choice[];
  centers: Center[];
  bcbas: Bcba[];
  mine: boolean;
  exportHref: string | null;
  /** The Table and Cards switch, which the page builds with its links. */
  view: React.ReactNode;
}) {
  const { t } = useWords();
  const w = t.clients.list;
  const [q, setQ] = useClientSearch();
  return (
    <IndexFilters
      path="/individuals"
      title={w.filtersTitle}
      exportHref={exportHref}
      filters={[
        // A new status starts its Show filter again: its counts are another status's.
        { key: "status", label: w.statusTabs, place: "row", start: "active", resets: ["attention"], options: statuses },
        ...(shows.length ? [{ key: "attention", label: w.show, place: "wide" as const, options: shows }] : []),
        { key: "rc", label: t.clients.field.regionalCenter, place: "panel", options: [{ value: "", label: w.allCenters }, ...centers.map((c) => ({ value: c.id, label: c.label }))] },
        ...(mine || bcbas.length
          ? [
              {
                key: "bcba",
                label: w.bcbaFilter,
                place: "panel" as const,
                options: [{ value: "", label: w.allBcbas }, ...(mine ? [{ value: "me", label: w.myCaseload }] : []), ...bcbas.map((b) => ({ value: b.id, label: b.name }))],
              },
            ]
          : []),
        { key: "sort", label: w.sort, place: "panel", counts: false, options: [{ value: "", label: w.byName }, { value: "ending", label: w.byEnd }] },
      ]}
    >
      <SearchInput aria-label={w.searchLabel} placeholder={w.searchLabel} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
      {view}
    </IndexFilters>
  );
}
