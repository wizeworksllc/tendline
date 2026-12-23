"use client";

import { IndexFilters, type IndexFilter } from "@/components/index-filters";
import { useWords } from "@/components/lang";

type Choice = { value: string; label: string; count?: number };

/**
 * PLAT-03, D-131: the row above the audit log. Action first (it starts on All actions), then the individual
 * once one is picked (from the search or a client's record), and Person in the Filters panel. The period and
 * the search go in `children`, at the end. Only IDs and codes reach the address, never a client's name.
 */
export function AuditFilters({ actions, client, people, children }: { actions: Choice[]; client: { id: string; initials: string } | null; people: Choice[]; children: React.ReactNode }) {
  const { t } = useWords();
  const w = t.settings.audit;
  const filters: IndexFilter[] = [
    { key: "view", label: w.action, place: "row", start: "all", options: actions },
    ...(client
      ? [{ key: "client", label: w.search.client, place: "row" as const, options: [{ value: "", label: w.allClients }, { value: client.id, label: w.client(client.initials) }] }]
      : []),
    { key: "staff", label: w.person, place: "panel", options: [{ value: "", label: t.common.everyone }, ...people] },
  ];
  return (
    <IndexFilters path="/settings/audit-log" title={w.filtersTitle} filters={filters}>
      {children}
    </IndexFilters>
  );
}
