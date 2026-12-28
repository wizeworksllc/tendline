// The staff sidebar's items (docs/07-standards/navigation.md §4). One typed
// list: who sees each item, its count, its requirement, and when it is built.
import { AUTHORIZATION_LIST_ROLES, STAFF_ROLES, type StaffRole } from "@tendline/contracts";
import type { NavKey } from "@tendline/i18n";
import {
  Bell, Building2, CalendarDays, CalendarOff, Clock, Contact, Newspaper, ChartColumn, FileText, GraduationCap, IdCard, Inbox, Landmark, ListTodo, Mail, MapPin, MessagesSquare, NotebookPen, PhoneCall, Receipt, ShieldAlert, ShieldCheck, Tag, Users,
  type LucideIcon,
} from "@tendline/ui/icons";

export type Role = StaffRole;

export const ALL_STAFF: readonly Role[] = STAFF_ROLES;

/** Keys of GET /api/v1/me/nav-counts (§8). */
export type CountKey = "approvals" | "referrals" | "messages" | "billingHolds" | "expiringCredentials" | "myTraining" | "notices" | "news" | "tasks" | "timeToApprove" | "incidents" | "timeOffToApprove" | "staffMessages" | "authorizations";

export interface NavEntry {
  id: string;
  section: "primary" | "caseload" | "operations";
  labelKey: NavKey;
  countLabelKey?: NavKey;
  /** A shorter label for the phone dock, when the full one would not fit on one line (navigation.md §11). */
  dockLabelKey?: NavKey;
  href: string;
  /** The part of the app the item stays current in, when it is wider than href. */
  area?: string;
  icon: LucideIcon;
  roles: readonly Role[];
  countKey?: CountKey;
  /** Shown only while the count is in the answer at all (a zero still shows it). */
  onlyWithCount?: boolean;
  req: string;
}

export const NAV: readonly NavEntry[] = [
  { id: "today", section: "primary", labelKey: "today", href: "/today", icon: CalendarDays, roles: ALL_STAFF, req: "DASH-01" },
  { id: "notices", section: "primary", labelKey: "notices", countLabelKey: "noticesCount", href: "/notifications", icon: Bell, roles: ALL_STAFF, countKey: "notices", req: "PLAT-04" },
  // MSG-01, MSG-03: team messages, with the unread count; near the top so the phone dock holds it.
  { id: "conversations", section: "primary", labelKey: "conversations", dockLabelKey: "conversationsDock", countLabelKey: "conversationsCount", href: "/conversations", icon: MessagesSquare, roles: ALL_STAFF, countKey: "staffMessages", req: "MSG-03" },
  { id: "library", section: "primary", labelKey: "library", dockLabelKey: "libraryDock", countLabelKey: "libraryCount", href: "/library", icon: Newspaper, roles: ALL_STAFF, countKey: "news", req: "CONTENT-01" },
  { id: "tasks", section: "primary", labelKey: "tasks", countLabelKey: "tasksCount", href: "/tasks", icon: ListTodo, roles: ALL_STAFF, countKey: "tasks", req: "TASK-04" },
  // D-169: a visit and its service log are one record; the count is the logs waiting for review.
  { id: "visits", section: "primary", labelKey: "visits", countLabelKey: "approvalsCount", href: "/visits/list", area: "/visits", icon: MapPin, roles: ["bcba", "owner", "operations"], countKey: "approvals", req: "VISIT-35" },
  { id: "clinicalNotes", section: "primary", labelKey: "clinicalNotes", href: "/notes", icon: NotebookPen, roles: ["bcba", "owner", "operations"], req: "VISIT-36" },
  { id: "myTraining", section: "primary", labelKey: "myTraining", countLabelKey: "myTrainingCount", href: "/my-training", icon: GraduationCap, roles: ALL_STAFF, countKey: "myTraining", onlyWithCount: true, req: "LMS-02" },
  { id: "referrals", section: "caseload", labelKey: "referrals", countLabelKey: "referralsCount", href: "/referrals", icon: Inbox, roles: ["owner", "operations"], countKey: "referrals", req: "REF-04" },
  { id: "messages", section: "caseload", labelKey: "messages", countLabelKey: "messagesCount", href: "/messages", icon: Mail, roles: ["owner", "operations"], countKey: "messages", req: "WEB-16" },
  { id: "clients", section: "caseload", labelKey: "clients", href: "/individuals", icon: Users, roles: ALL_STAFF, req: "CLIENT-01" },
  // AUTH-08, D-171: the count is what ends soon or runs low with no renewal request. Billing alone gets none.
  { id: "authorizations", section: "caseload", labelKey: "authorizations", countLabelKey: "authorizationsCount", href: "/authorizations", icon: ShieldCheck, roles: AUTHORIZATION_LIST_ROLES, countKey: "authorizations", req: "AUTH-08" },
  // D-89: who the agency works with, out of Settings. Open to the roles that read the agency's settings and billing.
  { id: "regionalCenters", section: "caseload", labelKey: "regionalCenters", href: "/regional-centers", icon: Landmark, roles: ["owner", "operations", "billing"], req: "PLAT-07" },
  // D-147: every service at every center. The same readers as Regional Centers, which it is a part of.
  { id: "services", section: "caseload", labelKey: "services", href: "/services", icon: Tag, roles: ["owner", "operations", "billing"], req: "PLAT-07" },
  { id: "communityPartners", section: "caseload", labelKey: "communityPartners", href: "/community-partners", icon: Building2, roles: ["owner", "operations", "billing"], req: "VISIT-17" },
  { id: "plans", section: "caseload", labelKey: "plans", href: "/plans", icon: FileText, roles: ["owner", "operations", "bcba"], req: "CLIENT-04" },
  { id: "training", section: "caseload", labelKey: "training", href: "/training", icon: GraduationCap, roles: ["owner", "operations", "bcba", "consultant"], req: "LMS-02" },
  // QA-01, QA-02: everyone reports; the count is incidents waiting for the person's review.
  { id: "incidents", section: "operations", labelKey: "incidents", countLabelKey: "incidentsCount", href: "/incidents", icon: ShieldAlert, roles: ALL_STAFF, countKey: "incidents", req: "QA-02" },
  { id: "crisis", section: "operations", labelKey: "crisis", href: "/crisis", icon: PhoneCall, roles: ["owner", "operations", "bcba", "crisis"], req: "CRISIS-01" },
  { id: "staff", section: "operations", labelKey: "staff", countLabelKey: "staffCount", href: "/staff", icon: IdCard, roles: ["owner", "operations"], countKey: "expiringCredentials", req: "STAFF-01" },
  { id: "directory", section: "operations", labelKey: "directory", href: "/directory", icon: Contact, roles: ALL_STAFF, req: "STAFF-07" },
  { id: "calendar", section: "operations", labelKey: "calendar", href: "/calendar", icon: CalendarDays, roles: ALL_STAFF, req: "CONTENT-09" },
  { id: "billing", section: "operations", labelKey: "billing", countLabelKey: "billingCount", href: "/billing", icon: Receipt, roles: ["owner", "operations", "billing"], countKey: "billingHolds", req: "BILL-01" },
  // TIME-01, TIME-03: everyone logs their own time; the badge counts what waits for the reader to approve.
  { id: "time", section: "operations", labelKey: "time", countLabelKey: "timeCount", href: "/time", icon: Clock, roles: ALL_STAFF, countKey: "timeToApprove", req: "TIME-01" },
  { id: "timeOff", section: "operations", labelKey: "timeOff", countLabelKey: "timeOffCount", href: "/time-off", icon: CalendarOff, roles: ALL_STAFF, countKey: "timeOffToApprove", req: "PTO-01" },
  { id: "reports", section: "operations", labelKey: "reports", href: "/reports", icon: ChartColumn, roles: ["owner", "operations"], req: "DASH-02" },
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
