import { listSort, sortRows } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { Partner } from "./partners";

export const PARTNER_SORTS = ["name", "clients", "assigned", "next", "payer"] as const; // slop-ok: the columns of this one table
export type PartnerSort = (typeof PARTNER_SORTS)[number];
export const PARTNER_SORT_START = "name";

/** D-159: what the community partners can be sorted by. */
export function partnerColumns(t: StaffWords): Record<PartnerSort, SortColumn<PartnerSort>> {
  const w = t.office.partners;
  return {
    name: { key: "name", label: t.settings.facilities.facility, holds: "text" },
    clients: { key: "clients", label: w.individuals, holds: "number" },
    assigned: { key: "assigned", label: w.assigned, holds: "text" },
    next: { key: "next", label: w.next, holds: "date" },
    payer: { key: "payer", label: w.whoPays, holds: "text" },
  };
}

export function sortPartners(partners: Partner[], asked: string | undefined): Partner[] {
  return sortRows(partners, listSort(asked, PARTNER_SORTS, PARTNER_SORT_START), {
    name: (p) => (p.place ?? p.customer).name,
    clients: (p) => p.place?.clients,
    assigned: (p) => p.place?.assigned?.[0],
    next: (p) => {
      const at = p.place?.schedule?.next?.start;
      return at && `${at.day}T${at.time}`;
    },
    payer: (p) => (p.place ? p.place.customer?.name : p.customer.name),
  });
}
