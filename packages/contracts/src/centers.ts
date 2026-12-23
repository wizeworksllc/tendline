// PLAT-07 (D-114): Regional Centers as the office works with them: what each
// one still needs, whose authorizations end soon, and where its months stand.
// The settings themselves (RegionalCenter, VendorService) are in index.ts.
import type { BillingCenterMonth, RegionalCenterDetail, RegionalCenterInput, RegionalCenterSummary, ServiceUnit, VendorServiceInput } from "./index.ts";

/** What stops a service's visits from being billed (a rate) or written up (its note form). */
export interface ServiceGap {
  service: { id: string; name: string };
  needs: "rate" | "kind";
  /** For "rate": it has a rate, but these visits are from before the first one starts. */
  rated: boolean;
  /** For "rate": approved visits no rate covers, and the day of the first. */
  visits: number;
  since: string | null;
}

/** One Regional Center in the office's list. */
export interface CenterWork extends RegionalCenterSummary {
  /** Authorizations that end within 30 days with nothing after them. */
  ending: number;
  /** Who the office assigned to it. Null for a reader who does not assign people (VISIT-18). */
  assigned: string[] | null;
  gaps: ServiceGap[];
  /** Last month's billing. Null for a center no longer used. */
  last: BillingCenterMonth | null;
}

/** PLAT-07, D-131: the list's Status filter: centers in use, or those kept only for their old invoices. */
export const CENTER_LIST_STATUSES = ["active", "retired", "all"] as const;
export type CenterListStatus = (typeof CENTER_LIST_STATUSES)[number];

/** GET /api/v1/centers */
export interface CenterWorkList {
  /** YYYY-MM: the month `last` is about. */
  lastMonth: string;
  items: CenterWork[];
}

/** An active individual's authorization that ends within 30 days, with nothing after it (AUTH-04). */
export interface CenterEnding {
  id: string;
  client: { id: string; firstName: string; lastName: string };
  service: { name: string; unit: ServiceUnit };
  endDate: string;
  unitsLeft: number;
  /** AUTH-06: the office already asked for the next one. */
  asked: boolean;
  coordinator: string | null;
}

/** GET /api/v1/centers/:id: one Regional Center on its own page. */
export interface CenterPage extends RegionalCenterDetail {
  /** The agency's local day today. */
  today: string;
  gaps: ServiceGap[];
  /** Soonest first. */
  ending: CenterEnding[];
  /** Individuals seen in the last 30 days. Null for a reader who does not see the schedule. */
  seen: number | null;
  /** Individuals with an authorization here that has not ended. The center can be stopped only when this is 0. */
  clientsWithOpenAuthorizations: number;
  /** Service Coordinators named on this center's active individuals, by name. */
  coordinators: { name: string; email: string | null; phone: string | null; clients: number }[];
  /** BILL-01, BILL-05: this month so far, then the months before, newest first. */
  months: (BillingCenterMonth & { month: string })[];
}

/** PATCH /api/v1/settings/vendor-services/:id: only the fields sent change. A rate and its start go together, and add a new rate. */
export type VendorServiceChange = Partial<VendorServiceInput> & { active?: boolean };

/** POST /api/v1/settings/regional-centers: a new center, and the first service it pays for when that is known. */
export type NewRegionalCenterInput = RegionalCenterInput & { service?: VendorServiceInput };
