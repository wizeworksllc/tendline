// The staff sidebar's items (docs/07-standards/navigation.md §4). One typed
// list: who sees each item, its count, its requirement, and when it is built.
import { STAFF_ROLES, type StaffRole } from "@tendline/contracts";
import type { NavKey } from "@tendline/i18n";
import {
  Bell, CalendarDays, Newspaper, ChartColumn, ClipboardCheck, FileText, GraduationCap, IdCard, Inbox, MapPin, PhoneCall, Receipt, Users,
  type LucideIcon,
} from "@tendline/ui/icons";

export type Role = StaffRole;

export const ALL_STAFF: readonly Role[] = STAFF_ROLES;

/** Keys of GET /api/v1/me/nav-counts (§8). */
export type CountKey = "approvals" | "referrals" | "billingHolds" | "expiringCredentials" | "myTraining" | "notices" | "news";

export interface NavEntry {
  id: string;
  section: "primary" | "caseload" | "operations";
  labelKey: NavKey;
  countLabelKey?: NavKey;
  href: string;
  /** The part of the app the item stays current in, when it is wider than href. */
  area?: string;
  icon: LucideIcon;
  roles: readonly Role[];
  countKey?: CountKey;
  /** Shown only while the count is in the answer at all (a zero still shows it). */
  onlyWithCount?: boolean;
  req: string;
  /** When the screen behind it is built (project plan), and what it is for. */
  sprint: string;
  summary: string;
}

export const NAV: readonly NavEntry[] = [
  { id: "today", section: "primary", labelKey: "today", href: "/today", icon: CalendarDays, roles: ALL_STAFF, req: "DASH-01", sprint: "Sprint 1", summary: "What needs doing today for your role: referrals on the clock, visits to approve, authorizations ending." },
  { id: "notices", section: "primary", labelKey: "notices", countLabelKey: "noticesCount", href: "/notifications", icon: Bell, roles: ALL_STAFF, countKey: "notices", req: "PLAT-04", sprint: "Sprint 6", summary: "Authorizations ending or low on units, credentials to renew, referrals near their answer time and visits sent back." },
  { id: "library", section: "primary", labelKey: "library", countLabelKey: "libraryCount", href: "/library", icon: Newspaper, roles: ALL_STAFF, countKey: "news", req: "CONTENT-01", sprint: "Q-31", summary: "Announcements and reference articles from the office, and the ones to confirm you have read." },
  { id: "approvals", section: "primary", labelKey: "approvals", countLabelKey: "approvalsCount", href: "/approvals", icon: ClipboardCheck, roles: ["bcba", "owner"], countKey: "approvals", req: "APPR-01", sprint: "Sprint 3", summary: "Flagged visits to review, and auto-approved visits to spot-check." },
  { id: "myTraining", section: "primary", labelKey: "myTraining", countLabelKey: "myTrainingCount", href: "/my-training", icon: GraduationCap, roles: ALL_STAFF, countKey: "myTraining", onlyWithCount: true, req: "LMS-02", sprint: "Sprint 5", summary: "The courses the office gave you, taken lesson by lesson, with a certificate at the end." },
  { id: "referrals", section: "caseload", labelKey: "referrals", countLabelKey: "referralsCount", href: "/referrals", icon: Inbox, roles: ["owner", "operations"], countKey: "referrals", req: "REF-04", sprint: "Sprint 1", summary: "New referrals on the 24-hour clock, and the decision on each." },
  { id: "clients", section: "caseload", labelKey: "clients", href: "/clients", icon: Users, roles: ALL_STAFF, req: "CLIENT-01", sprint: "Sprint 1", summary: "Client records, authorizations, the H.E.L.P. card and documents." },
  { id: "visits", section: "caseload", labelKey: "visits", href: "/visits/week", area: "/visits", icon: MapPin, roles: ["owner", "operations", "bcba"], req: "VISIT-01", sprint: "Sprint 2", summary: "Visits by consultant and day, checked against authorizations." },
  { id: "plans", section: "caseload", labelKey: "plans", href: "/plans", icon: FileText, roles: ["owner", "operations", "bcba"], req: "CLIENT-04", sprint: "Sprint 2", summary: "Behavior and crisis plans, with versions and signatures." },
  { id: "training", section: "caseload", labelKey: "training", href: "/training", icon: GraduationCap, roles: ["owner", "operations", "bcba", "consultant"], req: "LMS-02", sprint: "Sprint 5", summary: "Courses for families and facilities, who has each one, and how far they are." },
  { id: "crisis", section: "operations", labelKey: "crisis", href: "/crisis", icon: PhoneCall, roles: ["owner", "operations", "bcba", "crisis"], req: "CRISIS-01", sprint: "Sprint 4", summary: "The on-call roster and the crisis call log." },
  { id: "staff", section: "operations", labelKey: "staff", countLabelKey: "staffCount", href: "/staff", icon: IdCard, roles: ["owner", "operations"], countKey: "expiringCredentials", req: "STAFF-01", sprint: "Sprint 1", summary: "Staff records, credentials and expiry alerts." },
  { id: "billing", section: "operations", labelKey: "billing", countLabelKey: "billingCount", href: "/billing", icon: Receipt, roles: ["owner", "operations", "billing"], countKey: "billingHolds", req: "BILL-01", sprint: "Sprint 3", summary: "Month-end worksheets per Regional Center, and private-pay invoices." },
  { id: "reports", section: "operations", labelKey: "reports", href: "/reports", icon: ChartColumn, roles: ["owner", "operations"], req: "DASH-02", sprint: "Sprint 4", summary: "Hours against target, referrals and billing, by month and region." },
];

export const SECTION_LABELS: Record<NavEntry["section"], NavKey | null> = {
  primary: null,
  caseload: "caseload",
  operations: "operations",
};

/** NAV-02: the items a role may open. Others are not rendered at all. */
/** The places a person sees: every place any of their roles may open. */
export function navFor(roles: readonly Role[]): NavEntry[] {
  return NAV.filter((e) => e.roles.some((r) => roles.includes(r)));
}

export const navEntry = (id: string) => NAV.find((e) => e.id === id);
