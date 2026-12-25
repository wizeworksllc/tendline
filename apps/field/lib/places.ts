// The consultant app's places (docs/07-standards/navigation.md §4, D-91). One
// list for the sidebar, the phone dock, the More sheet and the search palette.
import type { StaffRole } from "@tendline/contracts";
import type { NavKey } from "@tendline/i18n";
import {
  Bell, Building2, CalendarDays, CalendarOff, CalendarRange, ClipboardCheck, ClipboardList, Clock, Contact, GraduationCap, Landmark, ListTodo, MessagesSquare, Newspaper, NotebookPen, PhoneCall, ShieldAlert, Users,
  type LucideIcon,
} from "@tendline/ui/icons";

/** What can wait for the person, as the sidebar counts it. */
export type PlaceCount = "tasks" | "notices" | "serviceLogs" | "messages";
export type PlaceSection = "primary" | "caseload" | "team" | "myJob";

export interface FieldPlace {
  id: string;
  section: PlaceSection;
  labelKey: NavKey;
  /** A shorter label for the phone dock, when the full one would not fit on one line (navigation.md §11). */
  dockLabelKey?: NavKey;
  href: string;
  icon: LucideIcon;
  count?: { key: PlaceCount; labelKey: NavKey };
  /** More addresses the place stays current on. */
  area?: readonly string[];
  /** Only people with one of these roles; everyone when left out. */
  roles?: readonly StaffRole[];
}

export const PLACES: readonly FieldPlace[] = [
  { id: "today", section: "primary", labelKey: "today", href: "/", icon: CalendarDays },
  { id: "schedule", section: "primary", labelKey: "schedule", href: "/schedule", icon: CalendarRange, area: ["/visits", "/sessions"] },
  { id: "tasks", section: "primary", labelKey: "tasks", href: "/tasks", icon: ListTodo, count: { key: "tasks", labelKey: "tasksCount" } },
  { id: "notices", section: "primary", labelKey: "notices", href: "/notifications", icon: Bell, count: { key: "notices", labelKey: "noticesCount" } },
  { id: "clients", section: "caseload", labelKey: "clients", href: "/individuals", icon: Users, area: ["/plans"] },
  // VISIT-18: the ones the office assigned the person to, and the ones their individuals are at.
  { id: "regionalCenters", section: "caseload", labelKey: "regionalCenters", href: "/regional-centers", icon: Landmark },
  { id: "communityPartners", section: "caseload", labelKey: "communityPartners", href: "/community-partners", icon: Building2 },
  // D-128: each visit by where its service log stands (VISIT-19).
  { id: "service-logs", section: "caseload", labelKey: "serviceLogs", href: "/service-logs", icon: ClipboardList, count: { key: "serviceLogs", labelKey: "serviceLogsCount" } },
  // VISIT-24 (D-128): the person's own individual notes, drafts first. A note opened from a list stays here too.
  { id: "notes", section: "caseload", labelKey: "individualNotes", href: "/notes", icon: NotebookPen },
  { id: "incidents", section: "caseload", labelKey: "incidents", href: "/incidents", icon: ShieldAlert },
  { id: "crisis", section: "caseload", labelKey: "crisis", dockLabelKey: "crisisDock", href: "/crisis", icon: PhoneCall },
  { id: "conversations", section: "team", labelKey: "conversations", dockLabelKey: "conversationsDock", href: "/conversations", icon: MessagesSquare, count: { key: "messages", labelKey: "conversationsCount" } },
  { id: "library", section: "team", labelKey: "library", href: "/library", icon: Newspaper },
  { id: "directory", section: "team", labelKey: "directory", href: "/directory", icon: Contact },
  { id: "time", section: "myJob", labelKey: "timeAndMileage", href: "/time", icon: Clock },
  { id: "timeOff", section: "myJob", labelKey: "timeOff", href: "/time-off", icon: CalendarOff },
  { id: "training", section: "myJob", labelKey: "myTraining", href: "/training", icon: GraduationCap },
  // SUP-03 (D-71): only the Consultant role has a supervision target.
  { id: "supervision", section: "myJob", labelKey: "mySupervision", href: "/supervision", icon: ClipboardCheck, roles: ["consultant"] },
];

/** The phone dock, then More (navigation.md §11). */
// slop-ok: which of the places above the dock holds, not a value list
export const DOCK = ["today", "clients", "crisis", "conversations"];

/** The sections' headings; the first group has none. */
export const SECTIONS: readonly { id: PlaceSection; labelKey?: NavKey }[] = [
  { id: "primary" },
  { id: "caseload", labelKey: "caseload" },
  { id: "team", labelKey: "team" },
  { id: "myJob", labelKey: "myJob" },
];

/** The places a person with these roles has. */
export const placesFor = (roles: readonly StaffRole[]): FieldPlace[] => PLACES.filter((p) => !p.roles || p.roles.some((r) => roles.includes(r)));

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** A visit's service log is drawn over the Service logs page, not the Schedule (D-152). */
const LOG = /^\/visits\/[^/]+\/service-log(\/|$)/;

/** Whether a page belongs to a place: its own address or one below it. Today is only "/"; a visit and a session are on the Schedule. */
export const isCurrent = (place: Pick<FieldPlace, "href" | "area">, path: string): boolean => {
  if (LOG.test(path)) return place.href === "/service-logs";
  return (place.href === "/" ? path === "/" : under(path, place.href)) || (place.area ?? []).some((a) => under(path, a));
};

/**
 * Under 1024 px the dock shows everywhere but on task screens (a visit, a
 * session, one task), which have a footer action in its place. A News and library
 * article keeps the dock; its confirm footer sits above it. Waiting to send
 * keeps the dock too (PLAT-08): it is a list to look at. A crisis call has its
 * own two buttons there.
 */
export const dockShows = (path: string) => !(under(path, "/visits") || under(path, "/sessions") || under(path, "/crisis/new") || path.startsWith("/tasks/"));

/** The sidebar collapse choice on this device (navigation.md §7): 1 collapsed, 0 expanded. */
export const SIDEBAR_COOKIE = "tl_sidebar";
