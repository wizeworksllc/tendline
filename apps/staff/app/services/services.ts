import type { VendorServiceRow } from "@tendline/contracts";
import { centerForm, centerPage } from "../regional-centers/centers";

/** The Services list's filters, as the address holds them. Empty or missing is All, except the status. */
export interface ServiceFilters {
  status?: string;
  center?: string;
  kind?: string;
}

/** The services the filters let through. A service at a center no longer in use counts as ended: nothing new can use it. */
export function pick(items: VendorServiceRow[], f: ServiceFilters): VendorServiceRow[] {
  return items.filter((s) => {
    const inUse = s.active && s.center.active;
    return (f.status === "all" || inUse === (f.status !== "ended")) && (!f.center || s.center.id === f.center) && (!f.kind || s.kind === f.kind);
  });
}

/** What the list's search reads: the name, the codes, the vendor number and the center. */
export const serviceText = (s: VendorServiceRow) => [s.name, s.serviceCode, s.subCode, s.vendorNumber, s.center.name, s.center.shortName].filter(Boolean).join(" ");

/** Where a row goes: the service's own form for those who change settings, else its center's page, which shows it. */
export const serviceHref = (s: VendorServiceRow, canEdit: boolean) =>
  canEdit ? `${centerForm.service(s.center.id, s.id)}?from=services` : `${centerPage(s.center.id)}#center-services`;
