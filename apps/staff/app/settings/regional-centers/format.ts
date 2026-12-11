// Words and numbers for the Regional Centers screens (PLAT-07).
import type { InvoiceMethod } from "@tendline/contracts";
import { words } from "@/lib/words";

const list = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" });
export const counties = (names: string[]) => list.format(names);

/** "Monthly invoice through DDS eBilling for Fresno, Kings and Tulare counties" */
export function invoiceLine(method: InvoiceMethod, names: string[]) {
  if (!names.length) return words.invoiceMethodLong[method];
  return `${words.invoiceMethodLong[method]} for ${counties(names)} ${names.length === 1 ? "county" : "counties"}`;
}
