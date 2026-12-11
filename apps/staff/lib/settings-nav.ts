// The settings sub-menu (PLAT-07). One typed list: the group, the page, its
// requirement, when it is built (project plan) and who may open it.
import { roleCan, type AccessLevel, type RoleCapability, type StaffRole } from "@tendline/contracts";

export interface SettingsEntry {
  slug: string;
  label: string;
  req: string;
  /** Empty when the page is built. */
  sprint: string;
  summary: string;
  /** What a role needs to open the page; none means every staff member. */
  need?: { cap: RoleCapability; level: AccessLevel };
}

export interface SettingsGroup {
  label: string;
  entries: SettingsEntry[];
}

const AGENCY = { cap: "settings", level: "read" } as const;

export const SETTINGS_NAV: readonly SettingsGroup[] = [
  {
    label: "You",
    entries: [
      { slug: "language", label: "Language", req: "NAV-12", sprint: "", summary: "The language you read Tendline in." },
      { slug: "sidebar", label: "Sidebar", req: "NAV-05", sprint: "", summary: "Your pinned clients, and whether the sidebar shows them." },
    ],
  },
  {
    label: "Agency",
    entries: [
      { slug: "general", label: "General", req: "PLAT-07", sprint: "", summary: "The agency's name, time zone, referral email and default language.", need: AGENCY },
      { slug: "branding", label: "Branding", req: "TEN-03", sprint: "", summary: "Logos, colors, fonts and the support contact families see.", need: AGENCY },
      { slug: "website", label: "Website", req: "WEB-07", sprint: "", summary: "What the public website's footer shows: email, phone hours, tagline and BCBA certificate.", need: AGENCY },
      { slug: "users", label: "Users and roles", req: "PLAT-01", sprint: "", summary: "Who has a staff account, their roles, and what each role can do.", need: AGENCY },
    ],
  },
  {
    label: "Billing",
    entries: [
      { slug: "regional-centers", label: "Regional Centers", req: "PLAT-07", sprint: "", summary: "", need: AGENCY },
      { slug: "holidays", label: "Holidays", req: "PLAT-07", sprint: "", summary: "", need: AGENCY },
      { slug: "mileage", label: "Mileage", req: "PLAT-07", sprint: "", summary: "The mileage rate and how drive distance is measured.", need: AGENCY },
      { slug: "payroll-file", label: "Payroll file", req: "PAY-01", sprint: "", summary: "How the pay period file is laid out for the payroll system.", need: AGENCY },
    ],
  },
  {
    label: "Clinical",
    entries: [
      { slug: "note-templates", label: "Note templates", req: "PLAT-07", sprint: "", summary: "Session note and document templates, per service.", need: AGENCY },
      { slug: "facilities", label: "Facilities", req: "VISIT-10", sprint: "", summary: "Group homes, day programs and supported living sites, with the address check-in is measured against.", need: AGENCY },
      { slug: "visit-verification", label: "Visit verification", req: "PLAT-07", sprint: "", summary: "Check-in radius and the thresholds that flag a visit for review.", need: AGENCY },
    ],
  },
  {
    label: "Security",
    entries: [
      { slug: "audit-log", label: "Audit log", req: "PLAT-03", sprint: "", summary: "", need: { cap: "audit_log", level: "read" } },
      { slug: "data-export", label: "Data export", req: "PLAT-06", sprint: "", summary: "Every record and file the agency holds, as one download.", need: { cap: "data_export", level: "read" } },
      { slug: "record-retention", label: "Record retention", req: "CLIENT-06", sprint: "", summary: "How long a discharged client's records are kept, and which are held past their date.", need: { cap: "record_retention", level: "read" } },
    ],
  },
];

/** The groups and pages these roles may open; a group with none left is dropped. */
export function settingsFor(roles: readonly StaffRole[]): SettingsGroup[] {
  return SETTINGS_NAV.map((g) => ({ ...g, entries: g.entries.filter((e) => !e.need || roleCan(roles, e.need.cap, e.need.level)) })).filter(
    (g) => g.entries.length > 0,
  );
}

export function settingsEntry(slug: string): SettingsEntry | undefined {
  return SETTINGS_NAV.flatMap((g) => g.entries).find((e) => e.slug === slug);
}
