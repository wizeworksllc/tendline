import type { CustomerSummary } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** BILL-07, D-159: what the customers can be sorted by. They start with the one that is latest to pay. */
export const CUSTOMER_SORTS = ["name", "terms", "work", "owed", "late"] as const; // slop-ok: the columns of this one table
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];
export const CUSTOMER_SORT_START = "-late";

export function customerColumns(t: StaffWords): Record<CustomerSort, SortColumn<CustomerSort>> {
  const w = t.office.customers;
  return {
    name: { key: "name", label: w.customer, holds: "text" },
    terms: { key: "terms", label: w.daysToPay, holds: "number" },
    work: { key: "work", label: w.notBilled, holds: "number" },
    owed: { key: "owed", label: w.owed, holds: "number" },
    late: { key: "late", label: w.payment, holds: "wait" },
  };
}

/** What the search bar reads: the name, the contact and the city. */
export const customerText = (cu: Pick<CustomerSummary, "name" | "contactName" | "city">) => [cu.name, cu.contactName, cu.city].filter(Boolean).join(" ");
