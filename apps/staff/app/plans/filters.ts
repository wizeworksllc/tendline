import type { PlanSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";

type Choice = { value: string; label: string; count: number };

/** D-159: what the plans can be sorted by, for the table's column names and a phone's Sort. */
export function planColumns(t: StaffWords): Record<PlanSort, SortColumn<PlanSort>> {
  const w = t.clients.plans;
  return {
    client: { key: "client", label: w.client, holds: "text" },
    plan: { key: "plan", label: w.plan, holds: "text" },
    status: { key: "status", label: t.clients.field.status, holds: "status" },
    signatures: { key: "signatures", label: w.signatures, holds: "number" },
    due: { key: "due", label: w.nextReview, holds: "date" },
    updated: { key: "updated", label: w.updated, holds: "date" },
  };
}

/** CLIENT-02, D-131: what narrows the plans. bcbas: empty for someone who sees only their own clients, so there is no BCBA filter. */
export function planFilters(t: StaffWords, { statuses, types, bcbas }: { statuses: Choice[]; types: Choice[]; bcbas: { id: string; name: string }[] }): IndexFilter[] {
  const w = t.clients.plans;
  return [
    { key: "view", label: w.statusTabs, icon: "status", start: "action", options: statuses },
    { key: "type", label: w.types, icon: "kind", options: types },
    ...(bcbas.length ? [{ key: "bcba", label: t.clients.field.bcba, icon: "staff" as const, options: [{ value: "", label: w.allBcbas }, ...bcbas.map((b) => ({ value: b.id, label: b.name }))] }] : []),
  ];
}
