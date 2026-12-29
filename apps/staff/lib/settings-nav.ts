// The agency's settings (PLAT-07, D-104): the Settings home and the menu beside
// each page. One typed list: the group, the page, its
// requirement, when it is built (project plan) and who may open it. Labels and
// summaries are words in the reader's language, keyed by group and slug (NAV-12).
import { roleCan, type AccessLevel, type RoleCapability, type StaffRole, type TenantFlag } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";

type Nav = StaffWords["shared"]["settingsNav"];
export type SettingsSlug = keyof Nav["pages"];
export type SettingsGroupId = keyof Nav["groups"];

export interface SettingsEntry {
  slug: SettingsSlug;
  req: string;
  /** Empty when the page is built. */
  sprint: string;
  /** What a role needs to open the page; none means every staff member. */
  need?: { cap: RoleCapability; level: AccessLevel };
  /** The agency switch (TEN-08) the page needs; without it the page is not there. */
  flag?: TenantFlag;
}

export interface SettingsGroup {
  id: SettingsGroupId;
  entries: SettingsEntry[];
}

const AGENCY = { cap: "settings", level: "read" } as const;

export const SETTINGS_NAV: readonly SettingsGroup[] = [
  {
    id: "agency",
    entries: [
      { slug: "general", req: "PLAT-07", sprint: "", need: AGENCY },
      { slug: "branding", req: "TEN-03", sprint: "", need: AGENCY },
      { slug: "domains", req: "TEN-02", sprint: "", need: { cap: "web_addresses", level: "read" } },
      { slug: "website", req: "WEB-07", sprint: "", need: AGENCY },
    ],
  },
  {
    id: "people",
    entries: [
      { slug: "users", req: "PLAT-01", sprint: "", need: AGENCY },
      // STAFF-06: the office keeps the steps (Owner, Ops).
      { slug: "onboarding", req: "STAFF-06", sprint: "", need: { cap: "staff_records", level: "write" } },
      // CAL-01 (D-86): whether staff may connect a calendar, and with which providers.
      { slug: "calendar-sync", req: "CAL-01", sprint: "", need: AGENCY, flag: "calendar_sync" },
      // D-175: what the agency switches on and off in the app consultants use.
      { slug: "consultant-app", req: "PLAT-07", sprint: "", need: AGENCY },
    ],
  },
  {
    id: "pay",
    entries: [
      { slug: "holidays", req: "PLAT-07", sprint: "", need: AGENCY },
      { slug: "mileage", req: "PLAT-07", sprint: "", need: AGENCY },
      { slug: "payroll-file", req: "PAY-01", sprint: "", need: AGENCY },
      { slug: "time-kinds", req: "TIME-01", sprint: "", need: AGENCY },
      { slug: "time-off-kinds", req: "PTO-01", sprint: "", need: AGENCY },
    ],
  },
  {
    id: "clinical",
    entries: [
      // VISIT-28 (D-146): what a consultant fills in for each visit comes first.
      { slug: "service-log-templates", req: "VISIT-28", sprint: "", need: AGENCY },
      { slug: "note-templates", req: "PLAT-07", sprint: "", need: AGENCY },
      { slug: "plan-templates", req: "CLIENT-03", sprint: "", need: AGENCY },
      { slug: "visit-verification", req: "PLAT-07", sprint: "", need: AGENCY },
      { slug: "report-deadlines", req: "RPT-03", sprint: "", need: AGENCY },
      { slug: "supervision", req: "SUP-02", sprint: "", need: AGENCY },
      // QA-01: the office keeps the list of incident kinds.
      { slug: "incident-kinds", req: "QA-01", sprint: "", need: { cap: "settings", level: "write" } },
    ],
  },
  {
    id: "data",
    entries: [
      { slug: "audit-log", req: "PLAT-03", sprint: "", need: { cap: "audit_log", level: "read" } },
      { slug: "record-retention", req: "CLIENT-06", sprint: "", need: { cap: "record_retention", level: "read" } },
      { slug: "data-export", req: "PLAT-06", sprint: "", need: { cap: "data_export", level: "read" } },
      // PLAT-13 (D-73): Owner and Ops bring in what they kept elsewhere.
      { slug: "import", req: "PLAT-13", sprint: "", need: { cap: "data_import", level: "write" } },
    ],
  },
];

/**
 * D-104: the pages about the person, not the agency. Every staff member opens
 * them from the menu on their name in the sidebar, never from Settings.
 */
export const YOU_PAGES: readonly SettingsEntry[] = [
  { slug: "profile", req: "PLAT-12", sprint: "" },
  { slug: "language", req: "NAV-12", sprint: "" },
  { slug: "sidebar", req: "NAV-05", sprint: "" },
  // CAL-02: each person connects their own calendar.
  { slug: "calendar", req: "CAL-02", sprint: "", flag: "calendar_sync" },
];

/** The person's own pages, with the agency's switches on (D-104). */
export function youPagesFor(switchedOn: readonly TenantFlag[] = []): SettingsEntry[] {
  return YOU_PAGES.filter((e) => !e.flag || switchedOn.includes(e.flag));
}

/** D-147: the settings behind each main page, which its Set up menu opens, in this order. */
export const SET_UP = {
  notes: ["note-templates"],
  regionalCenters: ["service-log-templates", "note-templates"],
  services: ["service-log-templates", "note-templates"],
  communityPartners: ["service-log-templates", "note-templates"],
  visits: ["service-log-templates", "note-templates", "visit-verification"],
  individuals: ["service-log-templates", "note-templates", "plan-templates", "import", "record-retention"],
  messages: ["website"],
  plans: ["plan-templates", "report-deadlines"],
  incidents: ["incident-kinds"],
  staff: ["users", "onboarding", "supervision"],
  calendar: ["holidays", "calendar-sync"],
  time: ["time-kinds", "mileage", "consultant-app"],
  timeOff: ["time-off-kinds", "holidays"],
  payroll: ["payroll-file", "mileage", "time-kinds"],
  reports: ["report-deadlines", "supervision"],
} as const satisfies Record<string, readonly SettingsSlug[]>;
export type SetUpPage = keyof typeof SET_UP;

/** The settings behind a page that this reader may open (D-147). None: the page has no Set up button. */
export function setUpFor(page: SetUpPage, roles: readonly StaffRole[], switchedOn: readonly TenantFlag[] = []): SettingsSlug[] {
  const open = new Set(settingsFor(roles, switchedOn).flatMap((g) => g.entries.map((e) => e.slug)));
  return SET_UP[page].filter((s) => open.has(s));
}

/** The groups and pages these roles may open, with the agency's switches on; a group with none left is dropped. */
export function settingsFor(roles: readonly StaffRole[], switchedOn: readonly TenantFlag[] = []): SettingsGroup[] {
  const open = (e: SettingsEntry) => (!e.need || roleCan(roles, e.need.cap, e.need.level)) && (!e.flag || switchedOn.includes(e.flag));
  return SETTINGS_NAV.map((g) => ({ ...g, entries: g.entries.filter(open) })).filter(
    (g) => g.entries.length > 0,
  );
}

export function settingsEntry(slug: string): SettingsEntry | undefined {
  return [...SETTINGS_NAV.flatMap((g) => g.entries), ...YOU_PAGES].find((e) => e.slug === slug);
}
