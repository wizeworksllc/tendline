import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { ClientSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";

type Choice = { value: string; label: string; count?: number };

/** D-159: what the individuals can be sorted by, for the table's column names and a phone's Sort. */
export function clientColumns(t: StaffWords): Record<ClientSort, SortColumn<ClientSort>> {
  const w = t.clients.list;
  return {
    name: { key: "name", label: w.client, holds: "text" },
    center: { key: "center", label: w.center, holds: "text" },
    bcba: { key: "bcba", label: t.clients.field.bcba, holds: "text" },
    used: { key: "used", label: w.unitsUsed, holds: "number" },
    ending: { key: "ending", label: w.authorization, holds: "date" },
    visit: { key: "visit", label: w.nextVisit, holds: "date" },
  };
}

/**
 * CLIENT-01, D-131: what narrows the individuals. bcbas: every BCBA, for someone who sees every client; mine: the
 * reader is a BCBA, so "My caseload" is offered. With neither, there is no BCBA filter. shows: empty when the flags
 * mean nothing for the status on screen.
 */
export function clientFilters(t: StaffWords, { statuses, shows, centers, bcbas, mine }: { statuses: Choice[]; shows: Choice[]; centers: { id: string; label: string }[]; bcbas: { id: string; name: string }[]; mine: boolean }): IndexFilter[] {
  const w = t.clients.list;
  return [
    // A new status starts its Show filter again: its counts are another status's.
    { key: "status", label: w.statusTabs, icon: "status", start: "active", resets: ["attention"], options: statuses },
    ...(shows.length ? [{ key: "attention", label: w.show, icon: "show" as const, options: shows }] : []),
    { key: "rc", label: t.clients.field.regionalCenter, icon: "center", options: [{ value: "", label: w.allCenters }, ...centers.map((c) => ({ value: c.id, label: c.label }))] },
    ...(mine || bcbas.length
      ? [{ key: "bcba", label: w.bcbaFilter, icon: "staff" as const, options: [{ value: "", label: w.allBcbas }, ...(mine ? [{ value: "me", label: w.myCaseload }] : []), ...bcbas.map((b) => ({ value: b.id, label: b.name }))] }]
      : []),
  ];
}
