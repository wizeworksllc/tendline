import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

export const SERVICE_SORTS = ["name", "center", "code", "vendor", "rate"] as const; // slop-ok: the columns of this one table
export type ServiceSort = (typeof SERVICE_SORTS)[number];
export const SERVICE_SORT_START = "name";

/** D-159: what the services can be sorted by. */
export function serviceColumns(t: StaffWords): Record<ServiceSort, SortColumn<ServiceSort>> {
  const w = t.office.centers;
  return {
    name: { key: "name", label: w.service, holds: "text" },
    center: { key: "center", label: w.center, holds: "text" },
    code: { key: "code", label: w.code, holds: "text" },
    vendor: { key: "vendor", label: w.vendorNumber, holds: "text" },
    rate: { key: "rate", label: w.rate, holds: "number" },
  };
}
