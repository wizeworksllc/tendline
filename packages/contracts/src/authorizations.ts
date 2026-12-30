// AUTH-08 (D-171): every authorization in one list for the office, and one of them whole, beside it.
import type { Authorization, AuthorizationStatus, ClientService, LocalTime, ServiceUnit, StaffRole, UnitsPeriod, VisitStatus } from "./index.ts";

/** Who opens the list: those who read authorizations as the office does. A consultant sees units left on the individual. */
export const AUTHORIZATION_LIST_ROLES = ["owner", "operations", "billing", "bcba"] as const satisfies readonly StaffRole[];
export const listsAuthorizations = (roles: readonly StaffRole[]) => roles.some((r) => (AUTHORIZATION_LIST_ROLES as readonly StaffRole[]).includes(r));

/** "ending": within 30 days, "low": under AUTH_UNITS_LOW_SHARE left; both only while nothing later is on file (AUTH-04). */
export const AUTHORIZATION_VIEWS = ["all", "open", "ending", "low", "requested", "ended"] as const;
export type AuthorizationView = (typeof AUTHORIZATION_VIEWS)[number];
export const AUTHORIZATION_VIEW_START = "open" satisfies AuthorizationView;
/** What narrows the list, and its spreadsheet. */
export const AUTHORIZATION_LIST_QUERY = ["view", "center", "kind", "bcba"] as const;
export type AuthorizationListQuery = Partial<Record<(typeof AUTHORIZATION_LIST_QUERY)[number], string | undefined>>;
export const AUTHORIZATION_SORTS = ["client", "service", "center", "left", "ends", "status"] as const;
export type AuthorizationSort = (typeof AUTHORIZATION_SORTS)[number];
/** What ends first is on top. */
export const AUTHORIZATION_SORT_START = "ends" satisfies AuthorizationSort;
/** Where one stands, in one badge. In this order: what waits, what needs work, what is fine, what is over. */
export const AUTHORIZATION_MARKS = ["requested", "ending", "low", "not_started", "in_effect", "ended"] as const;
export type AuthorizationMark = (typeof AUTHORIZATION_MARKS)[number];

/** The newest version of one authorization. The ones it replaced are on the individual's record (AUTH-07). */
export interface AuthorizationRow {
  id: string;
  number: string;
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  bcba: { id: string; name: string } | null;
  center: { id: string; name: string; shortName: string | null };
  service: { name: string; unit: ServiceUnit; kind: ClientService | null };
  startDate: string;
  endDate: string;
  unitsAuthorized: number;
  /** D-178: what staff may use. */
  unitsApproved: number;
  /** This month's when they are for each month (D-177). */
  unitsUsed: number;
  unitsPeriod: UnitsPeriod;
  status: AuthorizationStatus;
  renewalRequestedOn: string | null;
  /** Not ended, and its last day has not passed. */
  open: boolean;
  ending: boolean;
  low: boolean;
}

/** GET /api/v1/authorizations: every authorization the reader may see. */
export interface AuthorizationList {
  today: string;
  items: AuthorizationRow[];
}

/** One visit under it, newest first. No client: the page says who. */
export interface AuthorizationVisit {
  id: string;
  start: LocalTime;
  units: number;
  status: VisitStatus;
  late: boolean;
  checkOut: LocalTime | null;
}

/** GET /api/v1/authorizations/:id. The ID of an older version answers with the newest one. */
export interface AuthorizationDetail {
  today: string;
  row: AuthorizationRow;
  authorization: Authorization;
  /** The individual is discharged, so nothing about it changes any more. */
  discharged: boolean;
  /** Units of visits booked or not approved yet: they are not in `unitsUsed`. This month's when they are for each month. */
  unitsBooked: number;
  /** Null for a reader who does not see visits. */
  visits: { total: number; newest: AuthorizationVisit[] } | null;
}

/** Whether a row is in a view of the list. */
export function authorizationIn(view: AuthorizationView, a: AuthorizationRow): boolean {
  switch (view) {
    case "all": return true;
    case "open": return a.open;
    case "ending": return a.ending;
    case "low": return a.low;
    case "requested": return a.open && a.status === "renewal_requested";
    case "ended": return !a.open;
  }
}

/** The rows under every filter. An unknown view is the one the list starts on. */
export function pickAuthorizations(items: readonly AuthorizationRow[], q: AuthorizationListQuery): AuthorizationRow[] {
  const view = AUTHORIZATION_VIEWS.find((v) => v === q.view) ?? AUTHORIZATION_VIEW_START;
  return items.filter((a) => authorizationIn(view, a) && (!q.center || a.center.id === q.center) && (!q.kind || a.service.kind === q.kind) && (!q.bcba || a.bcba?.id === q.bcba));
}

export function authorizationMark(a: AuthorizationRow, today: string): AuthorizationMark {
  if (!a.open) return "ended";
  if (a.status === "renewal_requested") return "requested";
  if (a.ending) return "ending";
  if (a.low) return "low";
  return a.startDate > today ? "not_started" : "in_effect";
}

/** The sidebar's number: it ends soon or runs low, and nobody asked for a renewal. */
export const needsRenewalRequest = (a: AuthorizationRow) => (a.ending || a.low) && a.status !== "renewal_requested";
