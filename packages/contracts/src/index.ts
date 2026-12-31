// Shapes the API returns and the front ends read, and the fixed lists of values
// they use. The generated OpenAPI document joins in sprint 1.

export interface ApiError {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

/**
 * D-122: the faces served from the apps themselves, so no page asks Google or
 * any other font service. Tendline's own faces first, then the faces agencies
 * picked. An agency's face must be on this list.
 */
export const BUNDLED_FONTS = ["DM Sans", "DM Mono", "Nunito"] as const;

/** GET /api/v1/branding: public, no client data (TEN-03). */
export interface Branding {
  tenantSlug: string;
  domainKind: DomainKind;
  defaultLanguage: "en" | "es";
  displayName: string;
  shortName: string | null;
  /** A Silica UI Theme object: { name, tokens, dark?, fonts? }. */
  theme: {
    name?: string;
    tokens?: Record<string, string>;
    dark?: Record<string, string>;
    /**
     * D-122: `source` is Silica's word for the font catalog the face comes
     * from, not where it loads from. Every face is a file in the apps
     * (`@tendline/ui/fonts`); a "google" face must be one of BUNDLED_FONTS.
     */
    fonts?: { sans?: { family: string; source: "system" | "google"; weights?: number[] } };
  };
  /**
   * TEN-03, WEB-08: the agency's brand images. Each is the one the agency
   * uploaded on Settings: Website when it has, else the one Tendline set, else
   * null. A logo is the mark and name together, a wordmark the name alone, the
   * mark the square icon; the dark ones are drawn for dark backgrounds.
   */
  logoLight: string | null;
  logoDark: string | null;
  mark: string | null;
  wordmarkLight: string | null;
  wordmarkDark: string | null;
  /** The uploaded icon when it is a picture, for a phone's home screen, which shows no drawing (SVG). */
  homeScreenIcon: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  crisisLineNumber: string | null;
  privacyUrl: string | null;
  termsUrl: string | null;
  terminology: Record<string, { en: string; es: string }>;
  /** PLAT-01, TEN-03: what the sign-in pages show beside the form, set on Settings: Branding. */
  signIn: SignInBrand;
  /** The consultant app's address, for "On your phone?" on the staff sign-in page; null when the agency has none. */
  fieldApp: string | null;
}

/** PLAT-01, TEN-03: the sign-in pages' brand panel (D-60). */
export interface SignInBrand {
  /** The logo's height on the sign-in pages, in pixels (SIGN_IN_LOGO_HEIGHT); null keeps the standard size. Its width follows. */
  logoHeight: number | null;
  /** A line the agency writes for the panel, in both languages; null when it wrote none. */
  line: LocalText | null;
  /** The photo it uploaded for the panel, described in both languages; null when there is none. */
  photo: { src: string; width: number; height: number; alt: LocalText } | null;
}

/** PLAT-01, TEN-03: the logo's height above the sign-in form, in pixels; `standard` when the agency set none. */
export const SIGN_IN_LOGO_HEIGHT = { min: 32, max: 96, standard: 56 } as const;
/** PLAT-01, TEN-03: the longest line an agency may write for its sign-in panel, in each language. */
export const SIGN_IN_LINE_MAX = 160;

/** PATCH /api/v1/settings/branding/sign-in (PLAT-01, TEN-03). A blank height or line clears it. */
export interface BrandingSignInInput {
  logoHeight: number | null;
  line: LocalText | null;
}

// Every fixed list of values lives here once. The API validates against these,
// the database schema reads them, and @tendline/i18n holds their words.

export const INVOICE_METHODS = ["ebilling", "paper"] as const;
export type InvoiceMethod = (typeof INVOICE_METHODS)[number];
export const WORKSHEET_GROUPINGS = ["client_authorization", "client", "service"] as const;
export type WorksheetGrouping = (typeof WORKSHEET_GROUPINGS)[number];
export const UNIT_ROUNDINGS = ["per_visit", "per_month"] as const;
export type UnitRounding = (typeof UNIT_ROUNDINGS)[number];
/** D-177: how a Regional Center writes the units on an authorization: for each month, or for all its dates together. */
export const UNITS_PERIODS = ["month", "total"] as const;
export type UnitsPeriod = (typeof UNITS_PERIODS)[number];
/**
 * D-114: can the worksheet be laid out the way this center invoices? It bills a
 * line for each authorization, and each visit's units are rounded as it is
 * checked out. A center that wants one line for each individual, or a month
 * rounded once, can't be marked as checked.
 */
export const worksheetFits = (c: { worksheetGrouping: WorksheetGrouping; unitRounding: UnitRounding }): boolean => c.worksheetGrouping !== "client" && c.unitRounding === "per_visit";
export const SERVICE_UNITS = ["15min", "hour", "day", "visit"] as const;
export type ServiceUnit = (typeof SERVICE_UNITS)[number];

/**
 * Languages a client or staff member can speak, as language codes (BCP 47:
 * ISO 639 with a script or region only where needed). California's DDS
 * threshold languages, plus Portuguese and American Sign Language. Names are
 * in @tendline/i18n. Add a code here and its names there, in the same change.
 */
export const LANGUAGES = [
  "en", "es", "ar", "hy", "km", "yue", "cmn", "fa", "hi", "hmn", "ja", "ko",
  "lo", "ium", "pa", "pt", "ru", "tl", "th", "uk", "vi", "ase",
] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * STAFF-01, PLAT-02: how a staff member's job title reads in Spanish on the family portal:
 * "consultor", "consultora", or a form with no gender ("especialista"). The person chooses; never guessed.
 */
export const TITLE_FORMS = ["masculine", "feminine", "neutral"] as const;
export type TitleForm = (typeof TITLE_FORMS)[number];

/** A Regional Center the agency is vendored with (PLAT-07). Dates are YYYY-MM-DD. */
export interface RegionalCenter {
  id: string;
  name: string;
  shortName: string | null;
  counties: string[];
  invoiceMethod: InvoiceMethod;
  worksheetGrouping: WorksheetGrouping;
  unitRounding: UnitRounding;
  unitsPeriod: UnitsPeriod;
  /** The day billing staff checked the worksheet layout against a sample invoice. Null: not checked yet. */
  layoutCheckedOn: string | null;
  vendorContactName: string | null;
  vendorContactPhone: string | null;
  /** D-102: where the center takes special incident reports: a phone, a fax, and its online form (https). */
  sirPhone: string | null;
  sirFax: string | null;
  sirFormUrl: string | null;
  ebillingNotes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/** GET /api/v1/settings/regional-centers */
export interface RegionalCenterSummary extends RegionalCenter {
  serviceCount: number;
  /** The kinds of its active services: each needs a clinical note template (VISIT-07). */
  serviceKinds: ClientService[];
  /** Clients with status active whose Regional Center this is. */
  activeClients: number;
}

export interface VendorRate {
  id: string;
  rateCents: number;
  effectiveFrom: string;
  /** A month entered on or after its start billed this service at it: kept for corrections and audits. Until then it can be removed, typing mistakes included. */
  invoiced: boolean;
}

export interface VendorService {
  id: string;
  /** D-179: a service belongs to a Regional Center or to a community partner place; the other is null. */
  regionalCenterId: string | null;
  facilityId: string | null;
  name: string;
  /** Always set at a Regional Center; a partner may have none. */
  vendorNumber: string | null;
  serviceCode: string;
  subCode: string | null;
  unit: ServiceUnit;
  /** Which note template a visit for this service uses; null until set. */
  kind: ClientService | null;
  active: boolean;
  /** The rate in effect today; null when every rate starts later. */
  currentRate: VendorRate | null;
  /** The next rate that starts after today, if one is set. */
  nextRate: VendorRate | null;
  /** Every rate, newest start date first. */
  rates: VendorRate[];
  /** A month was invoiced with its codes: they are on that invoice, so they no longer change. */
  invoiced: boolean;
  /** An authorization counts its units, so the unit no longer changes. */
  authorized: boolean;
  /** Individuals with an authorization for it that has not ended. It can be ended only when this is 0. */
  openFor: number;
}

/** A service on the Services page, with the Regional Center that pays for it. */
/** A community partner place's services (D-179): what a change to one of them answers with. */
export interface PartnerServices {
  services: VendorService[];
}

/** GET /api/v1/settings/partner-services: every service of every community partner place, for the authorization form (D-179). */
export interface PartnerServiceList {
  items: (VendorService & { partner: { id: string; name: string; active: boolean } })[];
}

export interface VendorServiceRow extends VendorService {
  center: Pick<RegionalCenter, "id" | "name" | "shortName" | "active">;
}

/** GET /api/v1/settings/vendor-services: every service of every Regional Center, by name (D-147). */
export interface VendorServiceList {
  items: VendorServiceRow[];
}

/** PLAT-07, D-147: the Services page's Status filter: services in use, or those that ended. */
export const SERVICE_LIST_STATUSES = ["all", "active", "ended"] as const;
export type ServiceListStatus = (typeof SERVICE_LIST_STATUSES)[number];

/** GET /api/v1/settings/regional-centers/:id */
export interface RegionalCenterDetail extends RegionalCenterSummary {
  services: VendorService[];
}

/** PATCH /api/v1/settings/regional-centers/:id: only the fields sent change. POST: NewRegionalCenterInput. */
export type RegionalCenterInput = Partial<Omit<RegionalCenter, "id" | "createdAt" | "updatedAt">>;

/** POST /api/v1/settings/regional-centers/:id/services, or /partners/:id/services (D-179): the service and its first rate. */
export interface VendorServiceInput {
  name: string;
  /** Needed at a Regional Center; optional at a partner. */
  vendorNumber?: string | null;
  serviceCode: string;
  subCode?: string | null;
  unit: ServiceUnit;
  kind: ClientService;
  rateCents: number;
  effectiveFrom: string;
}

/** POST /api/v1/settings/vendor-services/:id/rates */
export interface VendorRateInput {
  rateCents: number;
  effectiveFrom: string;
}

export const CLIENT_STATUSES = ["active", "on_hold", "discharged"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];
export const CLIENT_SERVICES = ["crisis", "fbs", "consulting", "training"] as const;
export type ClientService = (typeof CLIENT_SERVICES)[number];
export const AUTHORIZATION_STATUSES = ["active", "renewal_requested", "ended"] as const;
export type AuthorizationStatus = (typeof AUTHORIZATION_STATUSES)[number];
/** PLAT-01: where a staff member's sign-in stands. none: not invited; invited: the set-password email went out; ready: they have a password. */
export const SIGN_IN_STATES = ["none", "invited", "ready"] as const;
export type SignInState = (typeof SIGN_IN_STATES)[number];

export const STAFF_ROLES = ["owner", "operations", "billing", "bcba", "consultant", "crisis"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** The query keys GET /api/v1/staff reads, also the staff page's URL. */
export const STAFF_LIST_QUERY = ["status", "q", "role", "attention", "sort", "size", "page"] as const;
/** D-159: what the staff list can be sorted by. */
export const STAFF_SORTS = ["name", "role", "supervisor", "caseload", "hours", "credentials"] as const;
export type StaffSort = (typeof STAFF_SORTS)[number];
export const STAFF_SORT_START = "name";
/** STAFF-01, D-131: the staff list's Status filter, and its Show filter (a credential lapsed or missing, or one that ends within 30 days). */
export const STAFF_LIST_STATUSES = ["all", "active", "inactive"] as const;
export type StaffListStatus = (typeof STAFF_LIST_STATUSES)[number];
export const STAFF_ATTENTION = ["lapsed", "expiring"] as const;
export type StaffAttention = (typeof STAFF_ATTENTION)[number];
/** STAFF-01: the filters the staff export keeps; every match, never a page. */
export const STAFF_EXPORT_QUERY = ["status", "q", "role", "attention", "sort"] as const;
export type StaffListQuery = Partial<Record<(typeof STAFF_LIST_QUERY)[number], string>>;

/** GET /api/v1/staff (STAFF-01). */
export interface StaffMember {
  id: string;
  name: string;
  title: string;
  roles: StaffRole[];
  region: string | null;
}

/** How one required credential stands today (STAFF-03). */
export const CREDENTIAL_STATES = ["current", "expiring", "expired", "missing"] as const;
export type CredentialState = (typeof CREDENTIAL_STATES)[number];

export interface CredentialType {
  id: string;
  name: string;
  requiredFor: StaffRole[];
  expires: boolean;
}

export interface Credential {
  id: string;
  type: { id: string; name: string; expires: boolean };
  number: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  /** current, expiring (within 30 days) or expired, for this row on its own. */
  state: Exclude<CredentialState, "missing">;
  /** Days until it expires on the agency's calendar (negative once expired); null if it does not expire. */
  daysLeft: number | null;
  /** False when a newer credential of the same type replaced it. */
  latest: boolean;
}

/** The worst required credential, for list rows and the sidebar count. */
export interface CredentialSummary {
  state: CredentialState;
  /** The credential the state is about; null when all are current. */
  typeName: string | null;
  /** Days until it expires (negative once expired); null when missing or not dated. */
  days: number | null;
  /** How many required credentials are not current. */
  problems: number;
}

/** A row of GET /api/v1/staff. */
export interface StaffSummary extends StaffMember {
  email: string;
  active: boolean;
  /** D-59: their last day, YYYY-MM-DD, while one is set. They work as usual through it; the worker switches them off when it ends. */
  leavesOn: string | null;
  supervisor: { id: string; name: string } | null;
  credentials: CredentialSummary;
  /** STAFF-01: clients (not discharged) this person works on, as their BCBA or on the client's team. */
  caseload: number;
  /** PLAT-01: their sign-in, and whether two-step sign-in is on. */
  signIn: SignInState;
  twoStep: boolean;
  /** DASH-04: hours this month (visits and facility sessions) and the month target; null for someone who delivers no visits. */
  month: { hours: number; target: number | null } | null;
  /** STAFF-01: the languages they work in. */
  languages: Language[];
  phone: string | null;
  /** PLAT-01: when they last used Tendline (their newest sign-in session or audited action), as an ISO time; null when never. */
  lastActive: string | null;
  /** PLAT-12: their photo, opened at /photos/:id; null shows their initials. */
  photoId: string | null;
  /** PLAT-12, D-131: their supervisor's photo, beside the supervisor's name in the list; null with no supervisor or no photo. */
  supervisorPhotoId: string | null;
}

/** PLAT-01, PORTAL-01, D-131: what Settings › Users shows: staff accounts, portal users, or what each role can do. */
export const USERS_SHOWS = ["people", "portal", "roles"] as const;
export type UsersShow = (typeof USERS_SHOWS)[number];

/** PORTAL-01: one person who signs in to the family portal. One person may be a contact for several clients. */
export interface PortalUser {
  userId: string;
  name: string;
  email: string | null;
  language: Language;
  /** The clients they are a contact for, with how they are related to each. */
  clients: Array<{ id: string; firstName: string; lastName: string; relationship: ContactRelationship }>;
  /** When the first portal invite went out, as an ISO time. */
  invitedAt: string | null;
  /** When they last used the portal, as an ISO time; null when they have not signed in yet. */
  lastActive: string | null;
}

/** GET /api/v1/settings/portal-users, by name. */
export interface PortalUserList {
  items: PortalUser[];
}

export type StaffCounts = Record<StaffListStatus, number>;

/** GET /api/v1/staff. Without ?page every match is returned (for pickers). */
export interface StaffList {
  items: StaffSummary[];
  /** The month the hours are for, YYYY-MM, on the agency's calendar. */
  month: string;
  counts: StaffCounts;
  /** Among the current status: someone's credential expires within 30 days, or one has lapsed or is missing. */
  attention: { expiring: number; lapsed: number };
  total: number;
  page: number;
  pageSize: number;
}

/** GET /api/v1/staff/:id */
export interface StaffDetail extends StaffSummary {
  phone: string | null;
  /** PAY-01: the ID the payroll system knows this person by. */
  payrollId: string | null;
  /** EXP-01: miles of the usual drive to work, taken off the day's first trip from home when the agency's rule says so. */
  commuteMiles: number;
  startDate: string | null;
  /** Each credential type this person's roles require, with where it stands. */
  required: { type: CredentialType; state: CredentialState; credential: Credential | null }[];
  /** Every credential on file, newest first, including replaced ones. */
  history: Credential[];
  clients: { id: string; firstName: string; lastName: string; status: ClientStatus }[];
  /** People who report to this person. */
  reports: { id: string; name: string; title: string }[];
  /** DASH-04: monthly hour targets, newest first. Empty for roles that do not deliver visits. */
  hourTargets: HourTarget[];
  /** How their title reads in Spanish on the family portal. */
  titleForm: TitleForm;
  /** PLAT-01 flow 10: work still booked to them, which deactivating leaves with nobody. */
  upcoming: { visits: number; onCallShifts: number };
}

/** POST and PATCH /api/v1/staff. PATCH changes only the fields sent. */
export interface StaffInput {
  name?: string;
  email?: string;
  roles?: StaffRole[];
  title?: string;
  region?: string | null;
  phone?: string | null;
  supervisorId?: string | null;
  languages?: Language[];
  startDate?: string | null;
  /** Sending it ends any last day: true or false takes effect now. */
  active?: boolean;
  /** D-59: the last day of an active person, today or later; null takes it back. */
  leavesOn?: string | null;
  /** PAY-01: the ID the payroll system knows this person by. */
  payrollId?: string | null;
  commuteMiles?: number;
  titleForm?: TitleForm;
}

/**
 * PLAT-01: what each staff role can do, as in docs/01-product/roles-and-permissions.md
 * (a test keeps the two the same). Roles are fixed; an agency may rename them.
 */
export const ROLE_CAPABILITIES = [
  "referrals", "client_details", "authorizations", "schedule", "check_in", "individual_notes", "behavior_data",
  "approve_visits", "plans", "signatures", "crisis_log", "billing_worksheets", "payroll_export", "dashboards",
  "staff_records", "user_management", "audit_log", "settings", "training", "data_export", "record_retention", "content", "web_addresses",
  "staff_documents", "onboarding", "staff_directory", "tasks",
  "report_deadlines",
  "data_import",
  "company_calendar",
  "goals",
  "staff_time",
  "incidents",
  "supervision",
  "staff_messages",
  "diagnoses",
  "place_assignments",
] as const;
export type RoleCapability = (typeof ROLE_CAPABILITIES)[number];
export const ACCESS_LEVELS = ["read", "write", "approve"] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];
/** Narrows an access level to some clients, records or views. */
export const ACCESS_SCOPES = [
  "own", "crisis", "own_team", "self", "own_units_left", "non_owner_roles",
  "owner_dashboard", "operations_dashboard", "supervisor_dashboard",
] as const;
export type AccessScope = (typeof ACCESS_SCOPES)[number];
export interface RoleAccess {
  can: AccessLevel[];
  scope?: AccessScope;
}

const grant = (...can: AccessLevel[]): RoleAccess => ({ can });
const only = (scope: AccessScope, ...can: AccessLevel[]): RoleAccess => ({ can, scope });

/** A role missing from a capability has no access to it. */
export const ROLE_ACCESS: Record<RoleCapability, Partial<Record<StaffRole, RoleAccess>>> = {
  referrals: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: grant("read") },
  client_details: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read"), bcba: only("own", "read", "write"), consultant: only("own", "read"), crisis: only("crisis", "read") },
  authorizations: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read"), bcba: only("own", "read"), consultant: only("own_units_left", "read") },
  schedule: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own", "read", "write"), consultant: only("own", "read", "write") },
  check_in: { bcba: only("own", "write"), consultant: only("own", "write") },
  individual_notes: { owner: grant("read"), operations: grant("read"), bcba: only("own", "read", "write"), consultant: only("own", "read", "write"), crisis: only("crisis", "read") },
  behavior_data: { owner: grant("read"), bcba: only("own", "read", "write"), consultant: only("own", "read", "write") },
  approve_visits: { owner: grant("approve"), bcba: only("own", "approve") },
  plans: { owner: grant("read", "write"), operations: grant("read"), bcba: only("own", "read", "write"), consultant: only("own", "read"), crisis: only("crisis", "read") },
  signatures: { owner: grant("read"), operations: grant("read", "write"), bcba: grant("read", "write") },
  crisis_log: { owner: grant("read"), operations: grant("read"), bcba: only("own", "read", "write"), consultant: only("own", "read", "write"), crisis: grant("read", "write") },
  billing_worksheets: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read", "write") },
  payroll_export: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read", "write") },
  dashboards: { owner: only("owner_dashboard", "read"), operations: only("operations_dashboard", "read"), billing: only("operations_dashboard", "read"), bcba: only("supervisor_dashboard", "read") },
  staff_records: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own_team", "read"), consultant: only("self", "read"), crisis: only("self", "read") },
  user_management: { owner: grant("write"), operations: only("non_owner_roles", "write") },
  audit_log: { owner: grant("read"), operations: grant("read") },
  settings: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read") },
  training: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own", "read", "write"), consultant: only("own", "read") },
  // PLAT-06: every record and file the agency holds, in one download. The Owner alone.
  data_export: { owner: grant("read") },
  // Q-14: how long records are kept, and which are held past their date. The Owner alone.
  record_retention: { owner: grant("read", "write") },
  // CONTENT-08: everyone reads what is addressed to them; Owner and Operations publish. An agency may let BCBAs publish too (a setting).
  content: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read"), bcba: grant("read"), consultant: grant("read"), crisis: grant("read") },
  // TEN-02: the agency's own web addresses. Adding or removing one changes where everyone signs in, so the Owner alone.
  web_addresses: { owner: grant("read", "write"), operations: grant("read"), billing: grant("read") },
  // STAFF-05: files on a staff record. The office keeps them; each person reads their own.
  staff_documents: { owner: grant("read", "write"), operations: grant("read", "write"), billing: only("self", "read"), bcba: only("self", "read"), consultant: only("self", "read"), crisis: only("self", "read") },
  // STAFF-06: the office keeps the steps and every list; each person ticks their own steps that are theirs to tick.
  onboarding: { owner: grant("read", "write"), operations: grant("read", "write"), billing: only("self", "read", "write"), bcba: only("self", "read", "write"), consultant: only("self", "read", "write"), crisis: only("self", "read", "write") },
  // STAFF-07: everyone can find a colleague's work phone and email.
  staff_directory: { owner: grant("read"), operations: grant("read"), billing: grant("read"), bcba: grant("read"), consultant: grant("read"), crisis: grant("read") },
  // TASK-01, TASK-04: everyone makes tasks and works their own; Owner and Operations see every task.
  tasks: { owner: grant("read", "write"), operations: grant("read", "write"), billing: only("self", "read", "write"), bcba: only("self", "read", "write"), consultant: only("self", "read", "write"), crisis: only("self", "read", "write") },
  // RPT-01, RPT-04 (D-69): report schedules and the reports due. A BCBA, for their own clients and team.
  report_deadlines: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own", "read", "write") },
  // PLAT-13 (D-73): bringing in clients, contacts, staff and authorizations from a CSV. Owner and Operations.
  data_import: { owner: grant("write"), operations: grant("write") },
  // CONTENT-09: everyone reads the company calendar; Owner and Operations add its events.
  company_calendar: { owner: grant("read", "write"), operations: grant("read", "write"), billing: grant("read"), bcba: grant("read"), consultant: grant("read"), crisis: grant("read") },
  // GOAL-01, GOAL-04 (D-72): a client's goals and charts. Data is taken in the visit under behavior_data.
  goals: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own", "read", "write"), consultant: only("own", "read") },
  // TIME, PTO (D-70, D-74): everyone logs their own time outside visits; the office and a person's supervisor approve it. Billing reads it for payroll.
  staff_time: { owner: grant("read", "write", "approve"), operations: grant("read", "write", "approve"), billing: grant("read"), bcba: only("own_team", "read", "write", "approve"), consultant: only("self", "read", "write"), crisis: only("self", "read", "write") },
  // QA-01, QA-02 (D-76, D-81): everyone reports incidents and reads their own and their clients'. Owner and Operations review
  // every one; a BCBA reviews those of the people they supervise.
  incidents: { owner: grant("read", "write", "approve"), operations: grant("read", "write", "approve"), billing: only("self", "read", "write"), bcba: only("own_team", "read", "write", "approve"), consultant: only("own", "read", "write"), crisis: only("self", "read", "write") },
  // SUP-01 to SUP-03 (D-71): supervision logs and each month against the target. A BCBA logs and reads their own team.
  supervision: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own_team", "read", "write") },
  // MSG-01 to MSG-04 (D-75): every staff member writes to colleagues and reads only the conversations they are in.
  staff_messages: { owner: only("self", "read", "write"), operations: only("self", "read", "write"), billing: only("self", "read", "write"), bcba: only("self", "read", "write"), consultant: only("self", "read", "write"), crisis: only("self", "read", "write") },
  // CLIENT-09 (D-89): what a client is diagnosed with. Billing and the crisis line do not need it for their work.
  diagnoses: { owner: grant("read", "write"), operations: grant("read", "write"), bcba: only("own", "read", "write"), consultant: only("own", "read") },
  // VISIT-18 (D-91): the office assigns people to Regional Centers and community partners; each person sees their own.
  place_assignments: { owner: grant("read", "write"), operations: grant("read", "write"), billing: only("self", "read"), bcba: only("self", "read"), consultant: only("self", "read"), crisis: only("self", "read") },
};

/** Does any of these roles have this capability at this level? Scope (own clients, self) narrows it further where rows are read. */
export const roleCan = (roles: readonly StaffRole[], cap: RoleCapability, level: AccessLevel): boolean =>
  roles.some((r) => ROLE_ACCESS[cap][r]?.can.includes(level) ?? false);

/** Whose clients a role sees (HIPAA minimum necessary). */
export const CLIENT_SCOPES = ["all", "supervised_and_own", "crisis_on_call", "assigned"] as const;
export type ClientScope = (typeof CLIENT_SCOPES)[number];
export const ROLE_CLIENT_SCOPE: Record<StaffRole, ClientScope> = {
  owner: "all",
  operations: "all",
  billing: "all",
  bcba: "supervised_and_own",
  consultant: "assigned",
  crisis: "crisis_on_call",
};
/** The widest scope a person's roles give; CLIENT_SCOPES runs widest first. */
export const clientScopeOf = (roles: readonly StaffRole[]): ClientScope =>
  CLIENT_SCOPES.find((scope) => roles.some((role) => ROLE_CLIENT_SCOPE[role] === scope)) ?? "assigned";

/** POST /api/v1/staff/:id/credentials: a new credential, or a renewal of one on file. */
export interface CredentialInput {
  credentialTypeId: string;
  number?: string | null;
  issuedOn?: string | null;
  expiresOn?: string | null;
}

/** One authorization (AUTH-01). Its terms never change; a change is a new version (AUTH-07). */
export interface Authorization {
  id: string;
  number: string;
  /** D-179: `partner` is the community partner place whose service it is; null for a Regional Center's. */
  service: { id: string; name: string; vendorNumber: string | null; serviceCode: string; subCode: string | null; unit: ServiceUnit; partner: { id: string; name: string } | null };
  startDate: string;
  endDate: string;
  /** D-177: for each month, or for all the dates together, as its Regional Center writes them (`unitsPeriod`). */
  unitsAuthorized: number;
  /** D-178: what the office approves staff to use, at most `unitsAuthorized`, in the same unit and period. Units left count from it. */
  unitsApproved: number;
  /** Approved units: this month's when they are for each month, else all of them. */
  unitsUsed: number;
  unitsPeriod: UnitsPeriod;
  status: AuthorizationStatus;
  /** The day renewal was asked for, in the agency's time zone. */
  renewalRequestedOn: string | null;
  /** AUTH-06: every renewal request written down for it, newest first. */
  renewalRequests: RenewalRequest[];
  version: number;
  supersedesId: string | null;
}

/** AUTH-06: what a renewal request asks the Regional Center for. */
export interface RenewalRequestInput {
  units: number;
  startDate: string;
  endDate: string;
  /** Why the client still needs the service. */
  reason: string;
}

/**
 * AUTH-06, D-54: where a renewal request stands. A draft can change; staff
 * send it themselves through the Regional Center's own channel and mark it
 * sent; then they record the day the Regional Center answered.
 */
export const RENEWAL_REQUEST_STATUSES = ["draft", "sent", "answered"] as const;
export type RenewalRequestStatus = (typeof RENEWAL_REQUEST_STATUSES)[number];

/** AUTH-06: a renewal request as written down, with who asked and when. */
export interface RenewalRequest extends RenewalRequestInput {
  id: string;
  status: RenewalRequestStatus;
  /** ISO time the request was first written. */
  requestedAt: string;
  requestedBy: { id: string; name: string } | null;
  /** The day staff sent it to the Regional Center, and who marked it. */
  sentOn: string | null;
  sentBy: { id: string; name: string } | null;
  /** The day the Regional Center answered. */
  answeredOn: string | null;
}

/** POST .../renewal-requests/:requestId/sent and /answered: the day it happened, on the reader's calendar. */
export interface RenewalRequestDay {
  on: string;
}

/**
 * GET /api/v1/clients/:id/authorizations/:authId/renewal-draft: a suggestion
 * to start the renewal panel from, and the words to send. Tendline never
 * emails it: the request names the client, so staff send it the way the
 * Regional Center takes client details (D-54).
 */
export interface RenewalDraft {
  /** Units for the new period at the rate used so far: for an average month when they are for each month (D-177). */
  units: number;
  /** The day after the current end, and a period as long as the current one. */
  startDate: string;
  endDate: string;
  /** About how many units a week were used so far; null before any were used. */
  weeklyRate: number | null;
  coordinator: { name: string | null; email: string | null; phone: string | null };
  /** The words to send, in English, from the request (or this suggestion when none was written down). */
  text: string;
}

/** AUTH-06 limits. */
export const RENEWAL_REASON_MAX = 2000;

/** A row of GET /api/v1/clients. */
export interface ClientSummary {
  id: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  uci: string | null;
  status: ClientStatus;
  services: ClientService[];
  city: string | null;
  regionalCenter: { id: string; name: string; shortName: string | null };
  bcba: { id: string; name: string } | null;
  /** The open authorization that ends first, for the list's burn-down column. */
  nextAuthorization: Pick<Authorization, "id" | "endDate" | "unitsAuthorized" | "unitsApproved" | "unitsUsed" | "unitsPeriod" | "status"> & {
    serviceName: string;
    /** The kind of service, for its short name in a narrow column ("Crisis", "FBS"). Null until the service is set up. */
    serviceKind: ClientService | null;
    unit: ServiceUnit;
  } | null;
  /** The first booked visit from today on that has not been checked into, or null. */
  nextVisit: { id: string; start: LocalTime } | null;
  /**
   * True when the reader sees this client only because they are on the crisis line now.
   * Authorizations stay hidden from them, so a null nextAuthorization means nothing here.
   */
  crisisOnly: boolean;
}

/** CLIENT-01, D-139: the list's Status filter: each status, or everyone. */
export const CLIENT_LIST_STATUSES = ["all", ...CLIENT_STATUSES] as const;
export type ClientListStatus = (typeof CLIENT_LIST_STATUSES)[number];

export type ClientCounts = Record<ClientListStatus, number>;

/** GET /api/v1/clients: one page of the list, and the counts its tabs and filters show. */
/** CLIENT-01: a row of the clients list. planInUse: a plan is final (signed and in use); without one the client is still in intake. */
export type ClientListItem = ClientSummary & { planInUse: boolean };
/**
 * PLAT-12, D-131: a row of the list as the page shows it: the client's photo and their BCBA's, or null for initials.
 * Only the page of rows on screen carries them, so a long list never looks up every photo.
 */
export type ClientListEntry = ClientListItem & { photoId: string | null; bcbaPhotoId: string | null };

/** The list's "Show" filters: next authorization ends within 30 days, none open, or no plan in use yet. */
export const CLIENT_ATTENTION = ["ending", "unauthorized", "intake"] as const;
export type ClientAttention = (typeof CLIENT_ATTENTION)[number];

export interface ClientList {
  items: ClientListEntry[];
  /** Clients per status, with search and Regional Center applied. */
  counts: ClientCounts;
  /** In the current status: next authorization ends within 30 days, none open, or no plan in use (intake). */
  attention: Record<ClientAttention, number>;
  /** Rows matching every filter, across all pages. */
  total: number;
  page: number;
  pageSize: number;
  /** The agency's date, to say "Today" or "Tomorrow" for the next visit. */
  today: string;
}

/** The query keys GET /api/v1/clients reads, also the clients page's URL. Never a search word: a name in a URL is PHI. */
/** bcba: "me" for the reader's own caseload, or a BCBA's staff ID (CLIENT-01). */
export const CLIENT_LIST_QUERY = ["status", "rc", "bcba", "attention", "sort", "size", "page"] as const;
/** D-159: what the list can be sorted by. `ending` is the open authorization that ends first, `used` how much of it is used. */
export const CLIENT_SORTS = ["name", "center", "bcba", "used", "ending", "visit"] as const;
export type ClientSort = (typeof CLIENT_SORTS)[number];
export const CLIENT_SORT_START = "name";
export type ClientListQuery = Partial<Record<(typeof CLIENT_LIST_QUERY)[number], string>>;
/** GET /api/v1/clients/export (CLIENT-01): the list's filters, every page, as CSV. */
export const CLIENT_EXPORT_QUERY = ["status", "rc", "bcba", "attention", "sort"] as const;
/**
 * D-131: the list's filters a person sets, which Clear filters takes off (sort and the view stay).
 * On a phone every one but status sits behind the Filters button.
 */
export const CLIENT_FILTERS = ["status", "attention", "rc", "bcba"] as const;
/** POST /api/v1/clients/search: the same filters plus the words typed, sent in the body so no URL or log holds them. */
export type ClientSearch = ClientListQuery & ClientListScope & { q?: string };
/** D-161: ?staff=<id>: only those this person works on, as their BCBA or on their team. For a list inside their record, never a filter of the page. */
export interface ClientListScope {
  staff?: string;
}

/** GET /api/v1/clients/:id (CLIENT-01). Every read is audited (PLAT-03). */
/** VISIT-03, APPR-02: a community place the client goes, saved from a visit checked in there. */
export interface ClientPlace {
  id: string;
  name: string;
  savedOn: string;
  savedBy: string | null;
}
export const CLIENT_PLACE_NAME_MAX = 80;
/** POST /visits/:id/save-place: the check-in point of that visit becomes a place with this name. */
export interface ClientPlaceInput {
  name: string;
}

export interface ClientDetail extends ClientSummary {
  dob: string;
  language: Language;
  addressLine: string | null;
  zip: string | null;
  coordinatorName: string | null;
  coordinatorEmail: string | null;
  coordinatorPhone: string | null;
  /** VISIT-10: the group home, day program or supported living site the client belongs to. */
  facility: { id: string; name: string } | null;
  /** False until the geocoder finds the home address; until then a check-in there can't check the location. */
  mapped: boolean;
  /** VISIT-03: places a check-in also passes the location check at. */
  places: ClientPlace[];
  dischargedAt: string | null;
  authorizations: Authorization[];
  /** The numbers on the record's tabs: service logs, submitted notes, plan versions, goals, crisis calls, documents. */
  counts: { serviceLogs: number; notes: number; plans: number; goals: number; crisisCalls: number; documents: number };
  /** The newest final crisis plan, for the header's "Open crisis plan"; null when there is none. */
  crisisPlanId: string | null;
  /** PLAT-12: the client's photo, for staff who see the client; null shows initials. Never sent to the portal. */
  photoId: string | null;
  /** D-131: the consent on file for that photo; null when there is no photo. */
  photoConsent: PhotoConsent | null;
  createdAt: string;
  updatedAt: string;
}

/** The tabs of a client's record (CLIENT-01, CLIENT-09). Each is its own URL under the record's. */
export const CLIENT_TABS = ["overview", "profile", "service-logs", "notes", "plans", "goals", "authorizations", "documents", "crisis-calls", "incidents", "team", "contacts"] as const;
export type ClientTab = (typeof CLIENT_TABS)[number];

/** CLIENT-04, CLIENT-06: why a visit code (a row in cards) stopped working. */
export const CARD_END_REASONS = ["lost", "damaged", "discharged", "reissued"] as const;
export type CardEndReason = (typeof CARD_END_REASONS)[number];
/** The reasons staff give when they replace a visit code. "reissued" is one replaced for any other reason. */
export const CARD_REPLACE_REASONS = ["lost", "damaged", "reissued"] as const;
export type CardReplaceReason = (typeof CARD_REPLACE_REASONS)[number];

/** POST /clients/:id/card: make a visit code, or replace the active one (the reason is then required). */
export interface CardIssueInput {
  reason?: CardReplaceReason;
}

/**
 * GET /clients/:id/card: what the client's two printed pages hold (CLIENT-04, D-113): `card` is the visit code whose QR
 * code goes in the binder at the home, `help` the H.E.L.P. card for police and emergency crews, which has no QR code.
 * Neither carries a name: the client shows as initials on screen only.
 */
export interface ClientCardSheet {
  client: { id: string; initials: string; status: ClientStatus };
  /** Null when the client has no working visit code. */
  card: { shortCode: string; issuedOn: string; url: string | null } | null;
  /** The H.E.L.P. steps: the first steps of the newest final plan whose template prints them on the H.E.L.P. card. */
  help: { planTitle: string; steps: string[] } | null;
  past: { shortCode: string; issuedOn: string; endedOn: string; reason: CardEndReason }[];
}

/** The client's visit code that consultants scan at check-in (VISIT-02, CLIENT-04). */
export interface ClientCard {
  shortCode: string;
  /** The agency's day it was issued. */
  since: string;
  lastScan: LocalTime | null;
}

/** GET /api/v1/clients/:id/overview: the record's first tab. Audited as a view of the client. */
export interface ClientOverview {
  card: ClientCard | null;
  /** The current version of each plan: a draft or one out for signature when there is one, else the final one. */
  plans: PlanSummary[];
  /**
   * Units used a week over the last four weeks on the open authorization that
   * ends first, so the office can see if it will run out before it ends. Null
   * with no open authorization.
   */
  pace: { authorizationId: string; unitsPerWeek: number } | null;
}

/** A role on a client's team, besides their BCBA supervisor (CLIENT-05). */
export const CASE_ROLES = ["consultant", "crisis_backup", "bcba"] as const;
export type CaseRole = (typeof CASE_ROLES)[number];

export interface TeamMember {
  id: string;
  staff: { id: string; name: string; title: string };
  role: CaseRole;
  /** What they do on this case: "Weekday visits". */
  note: string;
  startedOn: string;
  /** Set once they left the team; the row stays as history. */
  endedOn: string | null;
}

/** GET /api/v1/clients/:id/team. Current members first, then past ones, newest first. */
export interface ClientTeam {
  bcba: { id: string; name: string } | null;
  members: TeamMember[];
}

/** POST /api/v1/clients/:id/team: add someone, or change their role note (PATCH .../team/:memberId). */
export interface TeamMemberInput {
  staffId: string;
  role: CaseRole;
  note: string;
  /** STAFF-04: go ahead though the person is missing a required credential. */
  acknowledge?: boolean;
}

/** Who a contact is to the client. A guardian, parent or conservator speaks for the client; anyone else needs a release. */
export const CONTACT_RELATIONSHIPS = ["guardian", "parent", "conservator", "family", "facility", "school", "other"] as const;
export type ContactRelationship = (typeof CONTACT_RELATIONSHIPS)[number];
/** The relationships that speak for the client, so need no release. */
export const LEGAL_REPRESENTATIVES: readonly ContactRelationship[] = ["guardian", "parent", "conservator"];
/** How a contact may be reached. A text never names the client or their care. */
export const CONTACT_METHODS = ["text", "call", "email"] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];

export interface ClientContact {
  id: string;
  name: string;
  relationship: ContactRelationship;
  /** "Aunt", "Ms. Carter, case manager". */
  detail: string;
  phone: string | null;
  email: string | null;
  language: Language;
  contactBy: ContactMethod[];
  /** The last day a signed release lets the agency share with them; null when there is none or none is needed. */
  releaseExpiresOn: string | null;
  /** PORTAL-01: when they were let into the portal, or null. */
  portalInvitedOn: string | null;
  /** PORTAL-01: when they last used the portal (ISO time); null when never, or not in the portal. Staff lists only. */
  portalLastActive: string | null;
  /** PORTAL-04: a facility contact who sees the facility staff's training on the portal home. */
  houseManager: boolean;
}

/** GET /api/v1/clients/:id/contacts: the client's contacts, those who speak for the client first. */
export interface ClientContacts {
  items: ClientContact[];
  /** The agency's today, to tell a current release from an expired one. */
  today: string;
}

/** POST /api/v1/clients/:id/contacts and PATCH .../contacts/:contactId. */
export interface ContactInput {
  name: string;
  relationship: ContactRelationship;
  detail: string;
  phone: string | null;
  email: string | null;
  language: Language;
  contactBy: ContactMethod[];
  releaseExpiresOn: string | null;
  /** PORTAL-04: facility contacts only. */
  houseManager: boolean;
}

/** CLIENT-09: one diagnosis on a client's record. */
export interface ClientDiagnosis {
  id: string;
  name: string;
  /** The ICD-10 code, when it is known: "F84.0". */
  code: string | null;
  diagnosedOn: string | null;
}

/** GET /api/v1/clients/:id/diagnoses: the current ones, in the order they were added. */
export interface ClientDiagnoses {
  items: ClientDiagnosis[];
}

/** POST /api/v1/clients/:id/diagnoses and PUT .../diagnoses/:diagnosisId. */
export type DiagnosisInput = Omit<ClientDiagnosis, "id">;
export const DIAGNOSIS_NAME_MAX = 300;

/** What an uploaded file on a client's record is (CLIENT-07). Plans are listed beside them but are their own records. */
export const DOCUMENT_KINDS = ["consent", "authorization", "assessment", "referral", "report", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
/** The file types the record takes: PDFs and photos of paper. */
export const DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/heic"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
/** The largest file the record takes, in bytes (20 MB). */
export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;

export interface ClientDocument {
  id: string;
  kind: DocumentKind;
  title: string;
  fileName: string;
  contentType: DocumentType;
  sizeBytes: number;
  familyCanSee: boolean;
  uploadedOn: string;
  uploadedBy: { id: string; name: string } | null;
}

/** GET /api/v1/clients/:id/documents: uploads newest first. Plans are read from /clients/:id/plans. */
export interface ClientDocuments {
  items: ClientDocument[];
}

/** PATCH /api/v1/documents/:id: what staff can change after the upload. The file itself never changes. */
export interface DocumentChanges {
  title?: string;
  kind?: DocumentKind;
  familyCanSee?: boolean;
}

/** STAFF-05: what a file on a staff member's record is. */
export const STAFF_DOCUMENT_KINDS = ["offer_letter", "id", "certificate", "license", "background_check", "tax_form", "other"] as const;
export type StaffDocumentKind = (typeof STAFF_DOCUMENT_KINDS)[number];

/** STAFF-05: one file on a staff record. The same file types and size as a client's documents. */
export interface StaffDocument {
  id: string;
  kind: StaffDocumentKind;
  title: string;
  fileName: string;
  contentType: DocumentType;
  sizeBytes: number;
  /** The day an ID or certificate runs out, or null. */
  expiresOn: string | null;
  /** Days from the agency's today to expiresOn; negative once it has passed. */
  daysLeft: number | null;
  uploadedOn: string;
  uploadedBy: { id: string; name: string } | null;
}

/** GET /api/v1/staff/:id/documents and /me/documents: newest first. */
export interface StaffDocuments {
  items: StaffDocument[];
}

/** PATCH /api/v1/staff-documents/:id. The file itself never changes. */
export interface StaffDocumentChanges {
  title?: string;
  kind?: StaffDocumentKind;
  expiresOn?: string | null;
}

/** STAFF-06: the two lists an agency keeps. Offboarding starts with a last day (D-59). */
export const CHECKLISTS = ["onboarding", "offboarding"] as const;
export type ChecklistKind = (typeof CHECKLISTS)[number];
/** Who ticks a step: the office, or the staff member themselves. */
export const CHECKLIST_WHO = ["office", "person"] as const;
export type ChecklistWho = (typeof CHECKLIST_WHO)[number];
/** The most steps one list holds. */
export const CHECKLIST_MAX_STEPS = 40;

export interface ChecklistStep {
  id: string;
  list: ChecklistKind;
  title: string;
  who: ChecklistWho;
}

/** GET /api/v1/settings/checklists: the agency's steps, in order. */
export interface ChecklistSteps {
  onboarding: ChecklistStep[];
  offboarding: ChecklistStep[];
}

/** POST /api/v1/settings/checklists; PUT .../:id takes title and who. */
export interface ChecklistStepInput {
  list: ChecklistKind;
  title: string;
  who: ChecklistWho;
}

/** One step on one person's list. */
export interface ChecklistItem {
  id: string;
  title: string;
  who: ChecklistWho;
  /** Who ticked it and when (ISO 8601), or null while it is open. By is null under support access. */
  done: { at: string; by: { id: string; name: string } | null } | null;
  /** Whether the reader may tick or untick it. */
  canTick: boolean;
}

export interface StaffChecklist {
  list: ChecklistKind;
  /** The day the list was given. */
  givenOn: string;
  items: ChecklistItem[];
  done: number;
}

/** GET /api/v1/staff/:id/checklists and /me/checklists. */
export interface StaffChecklists {
  lists: StaffChecklist[];
  /** Lists with agency steps this person has not been given yet; the office can give them. Offboarding only once a last day is set. */
  canGive: ChecklistKind[];
}

/** STAFF-07: one active staff member, as every colleague sees them. No address, pay or credentials. */
export interface DirectoryPerson {
  id: string;
  name: string;
  title: string;
  region: string | null;
  /** The phone on the staff record, used as the work phone. */
  phone: string | null;
  email: string;
  photoId: string | null;
}

/** GET /api/v1/directory?q=&region=: active staff by name. */
export interface Directory {
  items: DirectoryPerson[];
  /** Every region active staff work in, for the filter. */
  regions: string[];
}
export const DIRECTORY_QUERY = ["q", "region"] as const;
export type DirectoryQuery = Partial<Record<(typeof DIRECTORY_QUERY)[number], string>>;

/**
 * CONTENT-09: an event on the company calendar. Times are agency time (D-26),
 * "HH:MM"; no start time means all day. No roles means everyone.
 */
export interface CompanyEvent {
  id: string;
  title: string;
  titleEs: string | null;
  place: string | null;
  placeEs: string | null;
  day: string;
  startsAt: string | null;
  endsAt: string | null;
  forRoles: StaffRole[];
}
/** POST /api/v1/calendar/events and PUT /api/v1/calendar/events/:id */
export type CompanyEventInput = Omit<CompanyEvent, "id">;
/** GET /api/v1/calendar?month=YYYY-MM: the month's holidays and the events meant for the reader. */
export interface CompanyCalendar {
  /** YYYY-MM */
  month: string;
  /** The agency's today, YYYY-MM-DD. */
  today: string;
  holidays: { day: string; name: string }[];
  events: CompanyEvent[];
  /** PTO-04: approved time off that touches the month. Names and days only, no kind or note. */
  off: WhoIsOff["items"];
  /** Owner and Operations add, change and remove events. */
  canEdit: boolean;
}

// Calendar sync (CAL-01 to CAL-05, D-86). One way only: Tendline puts a
// person's own work in their own calendar and never reads it back. A calendar
// sits outside Tendline's HIPAA walls, so an event holds a kind title, start
// and end, and a link to the item in the app: never a client, an address or a
// note. Company events (CONTENT-09) carry their own title and place.

/** CAL-05: the providers a person may connect. "test" is the laptop driver (CALENDAR_DRIVER=test), never offered in production. */
export const CALENDAR_PROVIDERS = ["google", "microsoft", "test"] as const;
export type CalendarProvider = (typeof CALENDAR_PROVIDERS)[number];
/** CAL-03: what goes to a calendar. Each is the person's own. */
export const CALENDAR_SOURCE_KINDS = ["visit", "facility_session", "supervision", "time_off", "company_event"] as const;
export type CalendarSourceKind = (typeof CALENDAR_SOURCE_KINDS)[number];
/** CAL-02: where a connection stands. "removing": disconnected, and Tendline is taking its events back out. */
export const CALENDAR_STATES = ["connected", "needs_attention", "removing"] as const;
export type CalendarState = (typeof CALENDAR_STATES)[number];
/** CAL-03: why a connection needs attention, said plainly on the person's page. */
export const CALENDAR_PROBLEMS = ["access_ended", "provider_failed"] as const;
export type CalendarProblem = (typeof CALENDAR_PROBLEMS)[number];
/** CAL-02: the app a person connected from; event links open there. */
export const CALENDAR_APPS = ["staff", "field"] as const;
export type CalendarApp = (typeof CALENDAR_APPS)[number];
/** CAL-03: the days a calendar holds, around the agency's today. Older events stay in the calendar as they were. */
export const CALENDAR_WINDOW = { daysBack: 7, daysAhead: 60 } as const;
/** CAL-04: where an event's link opens, per app, with :id for the item. The address carries the ID only. */
export const CALENDAR_LINKS: Record<CalendarApp, Record<CalendarSourceKind, string>> = {
  staff: { visit: "/visits/:id", facility_session: "/visits", supervision: "/reports/supervision", time_off: "/time-off", company_event: "/calendar" },
  field: { visit: "/visits/:id", facility_session: "/sessions/:id", supervision: "/supervision", time_off: "/time-off", company_event: "/" },
};
/** CAL-02: each app's page the provider sends the person back to after they allow access. */
export const CALENDAR_CALLBACKS: Record<CalendarApp, string> = { staff: "/settings/calendar/callback", field: "/me/calendar/callback" }; // slop-ok: addresses, not words. The consultant app redirects its own to /settings/calendar/callback; the address stays the one each provider has on file.
/** CAL-02: what the last connect or disconnect did, in the calendar page's address (?calendar=). */
export const CALENDAR_NOTICES = ["connected", "disconnected", "failed"] as const;
export type CalendarNotice = (typeof CALENDAR_NOTICES)[number];
/** CAL-02: how long a connect link works before the person starts again. */
export const CALENDAR_STATE_MINUTES = 10;

/**
 * CAL-04: one event as a provider is sent it. All-day events have start and
 * end as days (the end is the day after the last); timed ones as moments
 * (ISO 8601). The time zone is the agency's.
 */
export interface CalendarEventPayload {
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  timeZone: string;
  /** A company event's own place; null for everything else. */
  place: string | null;
  /** The item in the app, by its ID only. */
  link: string;
}

/** GET /api/v1/settings/calendar-sync (CAL-01). 404 when the agency does not have the calendar_sync switch. */
export interface CalendarSyncSettings {
  /** Staff may connect a calendar. */
  enabled: boolean;
  /** The providers the agency lets staff use. */
  providers: CalendarProvider[];
  /** The providers this server can connect today. Empty until a real provider is set up. */
  available: CalendarProvider[];
  /** Staff with a calendar connected now. */
  connected: number;
  /** CAL-04: exactly what a visit looks like in a calendar, built the same way the sync builds it. */
  sample: CalendarEventPayload;
}

/** PUT /api/v1/settings/calendar-sync */
export interface CalendarSyncInput {
  enabled: boolean;
  providers: CalendarProvider[];
}

/** CAL-02: the reader's own connection. */
export interface CalendarConnection {
  provider: CalendarProvider;
  /** The account the provider named, such as the calendar's email address. */
  account: string;
  state: CalendarState;
  problem: CalendarProblem | null;
  connectedAt: string;
  /** When the last sync finished; null before the first. */
  syncedAt: string | null;
  /** Events Tendline keeps in the calendar now. */
  events: number;
  /** The agency turned calendar sync off, or no longer offers this provider: nothing is updated until it is back. */
  paused: boolean;
}

/** GET /api/v1/me/calendar (CAL-02). 404 when the agency does not have the calendar_sync switch. */
export interface MyCalendar {
  /** The agency lets staff connect, and at least one provider it chose can be connected. */
  offered: boolean;
  /** The providers the reader may pick. */
  providers: CalendarProvider[];
  connection: CalendarConnection | null;
}

/** POST /api/v1/me/calendar/start: where to send the person to allow access. */
export interface CalendarStartInput {
  provider: CalendarProvider;
  app: CalendarApp;
}
export interface CalendarStart {
  url: string;
}

/** POST /api/v1/me/calendar/connect: what the provider sent back to the app's callback page. */
export interface CalendarConnectInput {
  code: string;
  state: string;
}

/** PLAT-13 (D-73): what a CSV import brings in. */
export const IMPORT_KINDS = ["clients", "contacts", "staff", "authorizations", "customers"] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];
/** The largest CSV an import takes (2 MB), and its most rows. */
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 1000;
/**
 * The columns of each kind's CSV, in the template's order. The header row names
 * them; a file may put them in any order and leave out the ones not required.
 * A list in one cell (services, roles, languages, ways to reach) is codes split by ";".
 */
export const IMPORT_COLUMNS = {
  clients: [
    "first_name", "last_name", "preferred_name", "date_of_birth", "uci", "regional_center", "services", "language", "status",
    "address", "city", "zip", "coordinator_name", "coordinator_email", "coordinator_phone",
  ],
  contacts: ["client_uci", "name", "relationship", "who_they_are", "phone", "email", "language", "contact_by", "release_ends"],
  staff: ["name", "email", "job_title", "roles", "phone", "region", "languages", "start_date", "payroll_id"],
  authorizations: ["client_uci", "service_code", "authorization_number", "start_date", "end_date", "units"],
  customers: [
    "customer_name", "contact", "invoice_email", "phone", "address", "city", "state", "zip", "days_to_pay",
    "consulting_rate", "consulting_billed_by", "training_rate", "training_billed_by",
  ],
} as const satisfies Record<ImportKind, readonly string[]>;
export type ImportColumn = (typeof IMPORT_COLUMNS)[ImportKind][number];
/** The columns a row must fill. For staff, roles is needed only for someone new. */
export const IMPORT_REQUIRED = {
  clients: ["first_name", "last_name", "date_of_birth", "regional_center", "services"],
  contacts: ["client_uci", "name", "relationship", "contact_by"],
  staff: ["name", "email", "job_title"],
  authorizations: ["client_uci", "service_code", "authorization_number", "start_date", "end_date", "units"],
  customers: ["customer_name"],
} as const satisfies Record<ImportKind, readonly string[]>;

/** One row of the file as read: its cells in the template's column order ("" when empty or missing). */
export interface ImportRow {
  /** The line in the file, counting the header as 1. */
  line: number;
  cells: string[];
  /** Add a new record, or update one already there (staff matched by email, D-73). */
  action: "add" | "update";
  /** Why the row can't be saved. Empty when it can. */
  problems: string[];
}

/** POST /api/v1/settings/import/:kind/preview: every row, with its problems. Nothing is saved. */
export interface ImportPreview {
  kind: ImportKind;
  columns: string[];
  rows: ImportRow[];
  /** Problems with the file itself: a missing required column, a column it does not know, too many rows. */
  fileProblems: string[];
  /** Rows with at least one problem. Saving needs none, and no file problems. */
  withProblems: number;
}

/** POST /api/v1/settings/import/:kind: every row saved, or none (400 with the preview). */
export interface ImportResult {
  kind: ImportKind;
  added: number;
  updated: number;
}

/**
 * D-176: where each of the file's own columns goes, by the name in its first row. null is "Do not import".
 * Sent as the form field `map` (JSON) beside the file; with no map the file uses the template's names.
 */
export type ImportMap = Record<string, ImportColumn | null>;

/** How a column's match was found, strongest first: the last import's choice, the template's name, the same letters, another name for it. */
export const IMPORT_MATCH_HOW = ["remembered", "template", "similar", "alias"] as const;
export type ImportMatchHow = (typeof IMPORT_MATCH_HOW)[number];

/**
 * D-176: other names a spreadsheet gives a Tendline column. Compared like the column names, without
 * case, spaces or punctuation, and only among the columns of the kind being imported.
 */
export const IMPORT_ALIASES: Partial<Record<ImportColumn, readonly string[]>> = {
  first_name: ["first", "given name", "fname"],
  last_name: ["last", "surname", "family name", "lname"],
  preferred_name: ["nickname", "goes by"],
  date_of_birth: ["dob", "birth date", "birthday", "born"],
  uci: ["uci #", "uci number", "uci no"],
  client_uci: ["uci", "uci #", "uci number", "individual uci"],
  regional_center: ["rc", "center", "regional centre"],
  services: ["service"],
  language: ["primary language", "lang"],
  address: ["street", "street address", "address 1", "address line 1"],
  zip: ["zip code", "postal code"],
  coordinator_name: ["service coordinator", "sc", "sc name", "coordinator"],
  coordinator_email: ["sc email"],
  coordinator_phone: ["sc phone"],
  name: ["full name", "contact name", "staff name", "employee name"],
  relationship: ["relation", "relationship to individual"],
  who_they_are: ["detail", "description"],
  phone: ["phone number", "telephone", "mobile", "cell"],
  email: ["email address"],
  contact_by: ["contact method", "reach by", "preferred contact"],
  release_ends: ["release expires", "release end date", "roi expires"],
  job_title: ["title", "position"],
  roles: ["role"],
  languages: ["language", "languages spoken"],
  start_date: ["start", "hire date", "date hired", "auth start"],
  end_date: ["end", "auth end"],
  payroll_id: ["employee id", "employee number", "payroll number"],
  service_code: ["service", "code"],
  authorization_number: ["authorization", "auth #", "auth number", "authorization #"],
  units: ["units authorized", "authorized units"],
  customer_name: ["customer", "name", "agency", "facility"],
  contact: ["attention", "attn"],
  invoice_email: ["email", "billing email"],
  days_to_pay: ["terms", "net days", "payment terms"],
};

/** "First Name", "first_name" and "FIRST-NAME" are the same letters. */
export const importKey = (name: string): string =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * D-176: Tendline's match for each of the file's columns, in the file's order: the last import's choice
 * first, then the template's name, then the same letters, then another name for it. A Tendline column
 * goes to one file column only, the strongest match; the others get none and wait for a pick.
 */
export function suggestImportMatches(kind: ImportKind, headers: readonly string[], remembered: ImportMap = {}): { column: ImportColumn | null; how: ImportMatchHow | null }[] {
  const columns: readonly ImportColumn[] = IMPORT_COLUMNS[kind];
  const found = headers.map((raw, i) => {
    const header = raw.trim();
    const key = importKey(header);
    const kept = Object.hasOwn(remembered, header) ? remembered[header] : undefined;
    if (kept === null) return { i, column: null, how: "remembered" as const, rank: 0 };
    if (kept && columns.includes(kept)) return { i, column: kept, how: "remembered" as const, rank: 0 };
    const exact = columns.find((col) => col === header);
    if (exact) return { i, column: exact, how: "template" as const, rank: 1 };
    const similar = columns.find((col) => key && importKey(col) === key);
    if (similar) return { i, column: similar, how: "similar" as const, rank: 2 };
    const alias = columns.find((col) => key && IMPORT_ALIASES[col]?.some((a) => importKey(a) === key));
    if (alias) return { i, column: alias, how: "alias" as const, rank: 3 };
    return { i, column: null, how: null, rank: 4 };
  });
  const taken = new Set<ImportColumn>();
  const out: { column: ImportColumn | null; how: ImportMatchHow | null }[] = headers.map(() => ({ column: null, how: null }));
  for (const f of [...found].sort((a, b) => a.rank - b.rank || a.i - b.i)) {
    if (f.column === null) {
      out[f.i] = { column: null, how: f.how };
      continue;
    }
    if (taken.has(f.column)) continue;
    taken.add(f.column);
    out[f.i] = { column: f.column, how: f.how };
  }
  return out;
}

/** One of the file's columns, with its first few values and Tendline's match. */
export interface ImportHeader {
  /** The name in the file's first row. */
  header: string;
  /** Up to 3 of its first values that are not empty, for the person to see what the column holds. Never kept. */
  samples: string[];
  column: ImportColumn | null;
  /** How the match was found; null when there is none. "remembered" with column null is "Do not import" chosen last time. */
  how: ImportMatchHow | null;
}

/** POST /api/v1/settings/import/:kind/columns: the file's columns, matched where Tendline can. Nothing is saved. */
export interface ImportColumns {
  kind: ImportKind;
  headers: ImportHeader[];
  /** Rows under the first row. */
  rows: number;
  /** Problems with the file itself: empty, a column name twice, too many rows. */
  fileProblems: string[];
}

/** GET /api/v1/clients/:id/plans: every version of every plan, newest version first within each plan. */
export interface ClientPlans {
  items: PlanSummary[];
}

/** POST and PATCH /api/v1/clients. PATCH changes only the fields sent. */
export interface ClientInput {
  firstName?: string;
  lastName?: string;
  preferredName?: string | null;
  dob?: string;
  uci?: string | null;
  regionalCenterId?: string;
  services?: ClientService[];
  status?: ClientStatus;
  language?: Language;
  addressLine?: string | null;
  city?: string | null;
  zip?: string | null;
  coordinatorName?: string | null;
  coordinatorEmail?: string | null;
  coordinatorPhone?: string | null;
  bcbaId?: string | null;
  facilityId?: string | null;
  /** STAFF-04: go ahead though the BCBA is missing a required credential. */
  acknowledge?: boolean;
}

/** POST /api/v1/clients/:id/authorizations */
export interface AuthorizationInput {
  vendorServiceId: string;
  number: string;
  startDate: string;
  endDate: string;
  unitsAuthorized: number;
  /** D-178: at most `unitsAuthorized`; left out, the same. */
  unitsApproved?: number;
}

/**
 * GET /api/v1/me/nav-counts: the sidebar badges (navigation.md §8). A key is
 * present only once the module behind it is built.
 */
/**
 * GET /api/v1/search-index (PLAT-05): the people the search palette can jump
 * to. Small on purpose: names, UCI and status, no clinical data. The palette
 * filters it in the browser, so the words typed never leave the page.
 */
export interface SearchIndex {
  clients: Array<{ id: string; firstName: string; lastName: string; preferredName: string | null; uci: string | null; status: ClientStatus }>;
  staff: Array<{ id: string; name: string; title: string; active: boolean }>;
}

export interface NavCounts {
  approvals?: number;
  /** New referrals with less than 24 hours left to respond, or overdue (REF-04). */
  referrals?: number;
  billingHolds?: number;
  /** Required credentials of active staff that are expiring, expired or missing. */
  expiringCredentials?: number;
  /** LMS-02: the signed-in person's own courses not finished yet. Missing when they have no course at all. */
  myTraining?: number;
  /** NAV-07: when the signed-in person's current on-call shift ends, in the agency's time. Missing when they are not on call. */
  onCallUntil?: LocalTime;
  /** PLAT-04: the signed-in person's unread notices. */
  notices?: number;
  /** WEB-16: messages from the website not marked done. */
  messages?: number;
  /** TIME-03: time outside visits waiting for the reader to approve. */
  timeToApprove?: number;
  /** PTO-02: time off asked for and waiting for the reader to decide. */
  timeOffToApprove?: number;
  /** AUTH-08: authorizations that end soon or run low with no renewal request, for those who may ask for one and for a BCBA's own individuals. */
  authorizations?: number;
  /** CONTENT-03: news and library items waiting for them: unread announcements, changed items, and confirmations owed. */
  news?: number;
  /** TASK-04: the signed-in person's own open tasks that are overdue or due today. */
  tasks?: number;
  /** QA-02: incidents waiting for the signed-in person's review. Missing for those who review none. */
  incidents?: number;
  /** MSG-03: messages from colleagues the signed-in person has not read. */
  staffMessages?: number;
  /** REL-18: changes on What's new the signed-in person has not read. Missing when there are none. */
  whatsNew?: WhatsNewCount;
}

// Facilities (VISIT-10, CLIENT-01): places clients live or spend the day.

export const FACILITY_TYPES = ["group_home", "day_program", "supported_living", "other"] as const;
export type FacilityType = (typeof FACILITY_TYPES)[number];
/** VISIT-17: the Community partners filter: a kind of place, or everyone billed directly. Also the page's ?kind= values. */
export const PARTNER_KINDS = [...FACILITY_TYPES, "private_pay"] as const;
export type PartnerKind = (typeof PARTNER_KINDS)[number];

export interface Facility {
  id: string;
  name: string;
  type: FacilityType;
  addressLine: string;
  city: string;
  zip: string;
  phone: string | null;
  /** False until the geocoder finds the address; check-in there can't verify the location until then. */
  mapped: boolean;
  radiusMeters: number | null;
  customer: { id: string; name: string } | null;
  active: boolean;
  /** Active clients who belong to it. */
  clients: number;
  /** PLAT-12: a photo of the place; null shows its initials. */
  photoId: string | null;
  /** D-127: the weekly hours it is open, on the agency's clock (D-80). Empty: open at any time, so nothing is checked. */
  hours: AvailabilityWindow[];
}

/** GET /facilities */
export interface FacilityList {
  items: Facility[];
}

/**
 * VISIT-17 (D-111): who pays for training and consulting at a place: nobody yet, the
 * place itself (it becomes a private-pay customer), or a customer already on the list.
 */
export const PARTNER_PAYERS = ["nobody", "self", "other"] as const;
export type PartnerPayer = (typeof PARTNER_PAYERS)[number];

/** POST /settings/facilities (D-111). payer: the place pays for itself; its customer record is made in the same step. */
export interface NewFacilityInput extends FacilityInput {
  payer?: { contactName: string | null; email: string | null };
}
export interface FacilityAdded extends FacilityList {
  id: string;
  /** The customer made with it, when the place pays for itself. */
  customerId: string | null;
}

/** POST /facilities, PATCH /facilities/:id */
export interface FacilityInput {
  name?: string;
  type?: FacilityType;
  addressLine?: string;
  city?: string;
  zip?: string;
  phone?: string | null;
  radiusMeters?: number | null;
  customerId?: string | null;
  active?: boolean;
}

/**
 * VISIT-10: training or consulting at a facility for its staff. No client, so
 * no card and no note. Checked into by the facility's address, billed to the
 * facility's private-pay customer by the hours from check-in to check-out.
 */
export const FACILITY_SESSION_STATUSES = ["scheduled", "in_progress", "done", "cancelled"] as const;
export type FacilitySessionStatus = (typeof FACILITY_SESSION_STATUSES)[number];
export interface FacilitySession {
  id: string;
  facility: { id: string; name: string; mapped: boolean };
  staff: { id: string; name: string };
  service: PrivatePayService;
  /** What is taught or reviewed. Never a person's name. */
  topic: string | null;
  status: FacilitySessionStatus;
  scheduledStart: LocalTime;
  scheduledEnd: LocalTime;
  checkIn: LocalTime | null;
  checkOut: LocalTime | null;
  /** Minutes from check-in to check-out; null until checked out. */
  minutes: number | null;
  verification: VisitVerification | null;
  flags: VisitFlag[];
  cancelReason: string | null;
  /** The invoice that bills it; a void invoice does not count. */
  invoice: { id: string; number: string | null } | null;
  /** D-111: its day has passed and it was never checked in to, or never checked out of. The office says what happened. */
  overdue: boolean;
  /** D-111: the office said it took place: who (null when not known), the day they said so, and how they know. */
  held: { by: string | null; day: string; note: string } | null;
}
/** D-111: what happened to a session whose day has passed: it was held, it was not, or it moved to a day ahead. */
export const SESSION_OUTCOMES = ["held", "not_held", "moved"] as const;
export type SessionOutcome = (typeof SESSION_OUTCOMES)[number];
/** POST /api/v1/facility-sessions/:id/held (D-111): the office says a session took place, and when. */
export interface SessionHeldInput {
  day: string;
  start: string;
  end: string;
  note: string;
}

/** D-111: a session still to fix, as the partner list names it. */
export type SessionToFix = Pick<FacilitySession, "id" | "staff" | "service" | "scheduledStart" | "status">;
/** GET /api/v1/partners (D-111): a place on Community partners. The schedule parts are null for a reader without the schedule. */
export interface PartnerPlace extends Facility {
  /** The people assigned to it (VISIT-18), by name; null for a reader who may not see assignments. */
  assigned: string[] | null;
  schedule: { next: { start: LocalTime; service: PrivatePayService } | null; toFix: SessionToFix[] } | null;
  /** Finished sessions on no invoice. With no customer, nobody can bill them. */
  unbilled: number;
}
export interface PartnerPlaces {
  items: PartnerPlace[];
}
/** Who to call at a place: a house manager (PORTAL-04), or who is on shift now. */
export interface PartnerContact {
  name: string;
  phone: string | null;
}
/** GET /api/v1/partners/:id (D-111). Visits and incidents are null for a reader who may not see them. */
export interface PartnerDetail {
  facility: PartnerPlace;
  individuals: { id: string; firstName: string; lastName: string; uci: string | null; consultants: string[]; lastVisit: string | null; nextVisit: LocalTime | null }[];
  /** Visits at the place this month, and how many of its individuals had one in the last seven days. */
  visits: { done: number; booked: number; seenThisWeek: number } | null;
  /** Incidents of the individuals here: those the office has not reviewed, and how many in 90 days. */
  incidents: { open: { id: string; firstName: string; lastName: string; day: string }[]; last90: number } | null;
  managers: PartnerContact[];
  onShift: (PartnerContact & { until: LocalTime })[];
}
/** GET /api/v1/facility-sessions?facility&from&to. */
export interface FacilitySessionList {
  today: string;
  items: FacilitySession[];
}
/** POST /api/v1/facility-sessions; PATCH moves it (any field) or cancels it (status and cancelReason). */
export interface FacilitySessionInput {
  facilityId?: string;
  staffId?: string;
  service?: PrivatePayService;
  topic?: string | null;
  day?: string;
  start?: string;
  end?: string;
  status?: "cancelled";
  cancelReason?: string;
  /** STAFF-04: book even though the person has an expired credential. */
  acknowledge?: boolean;
}
/** GET /api/v1/me/facility-sessions/:id: the session screen in the consultant app. */
export interface MySession {
  session: FacilitySession;
  limits: { gpsAccuracyMeters: number; scheduleWindowMinutes: number };
  minutesFromStart: number;
  minutesSoFar: number | null;
  addressOnMap: boolean;
  /** VISIT-22: null once the session is done. */
  placeCheck: PlaceCheck | null;
  /** Where the facility is, for the address and directions on the session screen. A facility is a business: no client is in it. */
  place: { addressLine: string; city: string; zip: string; phone: string | null };
  /** The facility as a map point, for the small map on the session screen; null until its address is geocoded. */
  point: { lat: number; lng: number } | null;
  /** EXP-02 (D-175): the drive here and its miles, to change until they are paid. Null while there is none. */
  trip: VisitTrip | null;
  /** The agency pays the drive to a session, so miles can be added. */
  milesPaid: boolean;
  costsLock: VisitCostsLock | null;
}
/** A done session not billed yet, offered on a draft private-pay invoice of the facility's customer. */
export interface SessionToBill {
  id: string;
  day: string;
  facility: string;
  service: PrivatePayService;
  topic: string | null;
  staff: string;
  minutes: number;
}

// Visits (VISIT-01, VISIT-04, docs/03-architecture/visit-verification.md).

/** Where a visit's lifecycle stands. Cancelled visits stay on record with their reason. */
export const VISIT_STATUSES = ["scheduled", "in_progress", "submitted", "approved", "sent_back", "billed", "locked", "cancelled", "missed"] as const;
/** D-169: the steps of a visit, from booked to billed. `typed` stands in for the first three when nobody checked in (VISIT-30). */
export const VISIT_STEPS = ["booked", "checked_in", "checked_out", "typed", "submitted", "approved", "billed"] as const;
export type VisitStep = (typeof VISIT_STEPS)[number];
/** D-168: where a visit stands, from booked to billed, and the ways it can go another way. visitStage in @tendline/domain works it out. */
export const VISIT_STAGES = ["booked", "late", "now", "log", "review", "sent_back", "approved", "billed", "missed", "cancelled"] as const;
export type VisitStage = (typeof VISIT_STAGES)[number];
export type VisitStatus = (typeof VISIT_STATUSES)[number];
/** The visits that never had a service log to write, or do not have one yet. */
export const VISIT_NO_LOG_STATUSES = ["scheduled", "cancelled", "missed"] as const satisfies readonly VisitStatus[];
/** VISIT-01 (D-55): why a visit that was due did not happen. The words live in i18n. */
export const MISSED_REASONS = ["not_home", "late_cancel", "client_ill", "staff_unable", "other"] as const;
export type MissedReason = (typeof MISSED_REASONS)[number];
/** POST /api/v1/visits/:id/missed. A note is needed with "other". */
export interface MissedInput {
  reason: MissedReason;
  note: string | null;
}
export const VISIT_VERIFICATIONS = ["verified", "flagged"] as const;
export type VisitVerification = (typeof VISIT_VERIFICATIONS)[number];
export const VISIT_LOCATIONS = ["home", "community", "facility"] as const;
export type VisitLocation = (typeof VISIT_LOCATIONS)[number];
/** VISIT-26 (D-129): where the service took place, as the consultant says on the service log. `facility` names one of the agency's. The words live in i18n. */
export const SERVICE_LOG_PLACES = ["home", "facility", "on_site", "community_outing", "telephone", "telehealth", "office", "other"] as const;
export type ServiceLogPlace = (typeof SERVICE_LOG_PLACES)[number];
export interface FacilityName {
  id: string;
  name: string;
}
export interface ServiceLogLocation {
  place: ServiceLogPlace;
  /** The facility, when the place is one; else null. */
  facility: FacilityName | null;
  /** VISIT-29: where in the community, or where else; null for the other places and until it is written. */
  detail: string | null;
}
/** VISIT-29: the places that ask where. */
export const SERVICE_LOG_PLACES_WITH_WORDS = ["community_outing", "other"] as const satisfies readonly ServiceLogPlace[];
export const SERVICE_LOG_PLACE_DETAIL_MAX = 120;
/** PUT /api/v1/visits/:id/service-log/location. A facility is named with `facilityId`. */
export type ServiceLogLocationInput = { place: Exclude<ServiceLogPlace, "facility">; detail?: string | null } | { place: "facility"; facilityId: string };
/** GET /api/v1/visits/:id/service-log/location: what is chosen, and the facilities to choose from. */
export interface ServiceLogLocationChoice {
  location: ServiceLogLocation | null;
  facilities: FacilityName[];
}
/** VISIT-27 (D-138): the consultant's own words on the service log. Null when nothing was written. */
export interface ServiceLogDetails {
  servicesPerformed: string | null;
  additionalDetails: string | null;
  /** VISIT-28: the answers to the template's own fields, by key. */
  answers: NoteAnswers;
}
export const SERVICE_LOG_TEXT_MAX = 4000;
/** `site`: at a facility with no card, by the phone's location only (VISIT-10). */
/** `typed`: nobody checked in; a person typed the times on the service log (VISIT-30). */
export const CHECK_IN_METHODS = ["qr", "manual", "nfc", "site", "typed"] as const;
export type CheckInMethod = (typeof CHECK_IN_METHODS)[number];
/** Why a consultant checked in by hand (VISIT-05). The words live in i18n. */
export const MANUAL_REASONS = ["card_missing", "code_unreadable", "camera_broken", "other"] as const;
export type ManualReason = (typeof MANUAL_REASONS)[number];
/** The checks a visit can fail (visit-verification.md, "Checks at check-in and check-out"). */
export const VISIT_FLAG_CODES = [
  "CARD_MISMATCH",
  "CARD_INACTIVE",
  "OUTSIDE_RADIUS",
  "LOW_GPS_ACCURACY",
  "OUTSIDE_AUTH_DATES",
  "UNITS_EXCEEDED",
  "OFF_SCHEDULE",
  "DURATION_UNUSUAL",
  "MANUAL_CHECKIN",
  "CLOCK_SKEW",
  "MILEAGE_EDITED",
  "NO_LOCATION",
  "NO_ADDRESS_POINT",
  "TIMES_TYPED",
] as const;
export type VisitFlagCode = (typeof VISIT_FLAG_CODES)[number];
/** The checks a visit record lists, and the flags that fail each one. Mileage shows only as a flag. */
export const VISIT_CHECKS = ["card", "location", "time", "authorization"] as const;
export type VisitCheck = (typeof VISIT_CHECKS)[number];
export const VISIT_CHECK_FLAGS: Record<VisitCheck, readonly VisitFlagCode[]> = {
  card: ["CARD_MISMATCH", "CARD_INACTIVE", "MANUAL_CHECKIN"],
  location: ["OUTSIDE_RADIUS", "LOW_GPS_ACCURACY", "NO_LOCATION", "NO_ADDRESS_POINT"],
  time: ["TIMES_TYPED", "OFF_SCHEDULE", "DURATION_UNUSUAL", "CLOCK_SKEW"],
  authorization: ["OUTSIDE_AUTH_DATES", "UNITS_EXCEEDED"],
};
/** The views of the visits page: which visits a day shows. */
export const VISIT_VIEWS = ["all", "attention", "upcoming", "done", "cancelled"] as const;
export type VisitView = (typeof VISIT_VIEWS)[number];
/** A visit its consultant has finished and sent on. */
export const VISIT_DONE_STATUSES = ["submitted", "approved", "billed", "locked"] as const satisfies readonly VisitStatus[];
/** A visit a supervisor can still act on when it is flagged. */
/** PAY-01: approved visits, paid once in the first pay period exported after approval. */
export const VISIT_PAYABLE_STATUSES = ["approved", "billed", "locked"] as const satisfies readonly VisitStatus[];
/** Visits that delivered a service, so they bill or are held (BILL-03). */
export const VISIT_DELIVERED_STATUSES = ["approved", "submitted", "sent_back"] as const satisfies readonly VisitStatus[];

export const VISIT_REVIEWABLE_STATUSES = ["in_progress", "submitted", "sent_back"] as const satisfies readonly VisitStatus[];
/** The roles a visit can be booked for. */
export const BOOKABLE_ROLES = ["consultant", "bcba"] as const satisfies readonly StaffRole[];

/**
 * SCHED-06 (D-126): the roles that book, change and cancel visits for other people.
 * Anyone else who may book (a consultant) books, changes and cancels only their own visits.
 */
export const BOOKS_FOR_OTHERS_ROLES = ["owner", "operations", "bcba"] as const satisfies readonly StaffRole[];

/** SCHED-06: whether these roles book only their own visits. */
export const booksOnlyOwn = (roles: readonly StaffRole[]) => !roles.some((r) => (BOOKS_FOR_OTHERS_ROLES as readonly StaffRole[]).includes(r));

/** One failed check, with the numbers that explain it. Never client details. */
export interface VisitFlag {
  code: VisitFlagCode;
  /** OUTSIDE_RADIUS: how far from the address, and the radius allowed. */
  meters?: number;
  radiusMeters?: number;
  /** LOW_GPS_ACCURACY: the accuracy the phone reported. */
  accuracyMeters?: number;
  /** OFF_SCHEDULE: minutes early (negative) or late. DURATION_UNUSUAL: the visit's minutes and the usual range. */
  minutes?: number;
  usualMinutes?: [number, number];
  /** UNITS_EXCEEDED: units past the authorization. */
  units?: number;
  /** MILEAGE_EDITED: the miles worked out (null when none could be) and the miles claimed. */
  workedOutMiles?: number | null;
  claimedMiles?: number;
}

/**
 * A moment on the reader's own clock: "2026-12-10" and "09:04" (D-26). The
 * API turns the stored UTC moment into the zone the reader's device sent, and
 * reads a LocalTime it is sent in that same zone. With no zone it uses the
 * agency's.
 */
export interface LocalTime {
  day: string;
  time: string;
}

/** D-26: the cookie each app keeps the device's zone in, and the header it sends the API. */
export const TIME_ZONE_COOKIE = "tz";
export const TIME_ZONE_HEADER = "x-time-zone";

/** D-40: the language a sign-in screen is shown in, sent with its calls so the emailed code matches. */
export const LANG_HEADER = "x-tendline-lang";

/**
 * An IANA zone name ("America/Los_Angeles") this runtime knows, or null.
 * Offsets and POSIX strings ("+05:00", "EST5EDT") are refused: their signs
 * differ between JavaScript and Postgres.
 */
export function cleanZone(value: string | null | undefined): string | null {
  if (!value || value.length > 64 || !/^(UTC|[A-Za-z]+(\/[A-Za-z0-9_+-]+){1,2})$/.test(value)) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch (e) {
    // Intl throws RangeError for a zone it does not know.
    if (e instanceof RangeError) return null;
    throw e;
  }
}

/** GET /api/v1/visits (VISIT-01): one row of the visits page. */
export interface VisitSummary {
  id: string;
  status: VisitStatus;
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  /** VISIT-01: the region under their name, and the phone to call them about a late visit. */
  staff: { id: string; name: string; region: string | null; phone: string | null };
  /** APPR-02: who approved it last; null when nobody has, or when it was approved automatically. */
  approvedBy: { id: string; name: string } | null;
  /** kind: which note template the visit uses; null until the service has one (0021). */
  service: { name: string; unit: ServiceUnit; kind: ClientService | null };
  location: VisitLocation;
  /** VISIT-26: where the service took place. Until it is submitted, a visit booked at a facility starts with that one. Null when nobody has said. */
  serviceLogLocation: ServiceLogLocation | null;
  scheduledStart: LocalTime;
  scheduledEnd: LocalTime;
  checkIn: LocalTime | null;
  checkOut: LocalTime | null;
  /** Minutes from check-in to check-out, from the stored moments; null until checked out. */
  minutes: number | null;
  /** Minutes from the scheduled start to the scheduled end. */
  scheduledMinutes: number;
  verification: VisitVerification | null;
  flags: VisitFlag[];
  /** Billable units, worked out at check-out in the service's unit. */
  units: number | null;
  /** Still not checked into 15 minutes after its start. */
  late: boolean;
  /** VISIT-01: why it was missed, when it was (D-55). */
  missed: { reason: MissedReason; note: string | null } | null;
  /** D-146: what was done, from its service log: one line in every table of visits. Null until it is written. */
  servicesPerformed: string | null;
}

export interface VisitCounts {
  all: number;
  attention: number;
  upcoming: number;
  done: number;
  cancelled: number;
}

/** GET /api/v1/visits/week: one Monday-to-Sunday week of visits, for the week board. */
export interface VisitWeek {
  /** The Monday that starts the week. */
  week: string;
  /** VISIT-01: the regions staff work in, for the Region filter (?region=). */
  regions: string[];
  /** The agency's date. */
  today: string;
  /** Every visit in the week, cancelled ones too, in time order. */
  items: VisitSummary[];
  /** Over the whole week; "all" leaves out cancelled visits. */
  counts: VisitCounts;
  /** PTO-03: who has approved time off in the week, names and days only. */
  off: WhoIsOff["items"];
  /** PLAT-07: the agency's holidays in the week. */
  holidays: { day: string; name: string }[];
  /** Who ?client= narrows it to, when a visit is theirs. */
  client: ServiceLogPerson | null;
}

/** How a pin on the Visits map is coloured (D-47). The words live in i18n. */
export const VISIT_PIN_STATES = ["verified", "in_progress", "review", "other"] as const;
export type VisitPinState = (typeof VISIT_PIN_STATES)[number];

/** One visit's check-in point. Initials only: the map never shows a client's name (D-47). */
export interface VisitMapPin {
  id: string;
  /** "A.S." */
  initials: string;
  staff: { id: string; name: string };
  /** VISIT-01: the client's city, for the side list. Never the address or a name (D-47). */
  city: string | null;
  /** The check-in time on the reader's clock, "08:04". */
  checkIn: string;
  location: VisitLocation;
  state: VisitPinState;
  lat: number;
  lng: number;
}

/** GET /api/v1/visits/map: one day's check-in points, for the Visits map. */
export interface VisitMap {
  day: string;
  today: string;
  /** The staff regions there are, for the region filter. */
  regions: string[];
  pins: VisitMapPin[];
  /** Visits that day with no check-in point yet: not started, or checked in without a location. */
  waiting: number;
  /** Who ?client= narrows it to, when a visit is theirs. */
  client: ServiceLogPerson | null;
}

/** The query keys GET /api/v1/visits/map reads, also the Map view's URL. Never a client name. */
export const VISIT_MAP_QUERY = ["day", "staff", "region", "client"] as const;
export type VisitMapQuery = Partial<Record<(typeof VISIT_MAP_QUERY)[number], string>>;

export interface VisitList {
  /** The agency's day shown. */
  day: string;
  /** VISIT-01: the regions staff work in, for the Region filter (?region=). */
  regions: string[];
  /** The agency's today, so the page can say "Today". */
  today: string;
  items: VisitSummary[];
  counts: VisitCounts;
  /** Who ?client= narrows it to, when a visit is theirs. */
  client: ServiceLogPerson | null;
}

/** The query keys GET /api/v1/visits reads, also the visits page's URL. Never a client name. */
export const VISIT_LIST_QUERY = ["day", "view", "staff", "region", "client"] as const;
export type VisitListQuery = Partial<Record<(typeof VISIT_LIST_QUERY)[number], string>>;

/** The query keys GET /api/v1/visits/range reads, also the List view's URL. Never a client name. */
export const VISIT_RANGE_QUERY = ["from", "to", "view", "staff", "region", "client", "sort", "size", "page"] as const;
/** D-159: what the list of visits can be sorted by; it starts on the newest visit. */
export const VISIT_SORTS = ["visit", "client", "service", "staff", "state"] as const;
export type VisitSort = (typeof VISIT_SORTS)[number];
export const VISIT_SORT_START = "-visit";
export type VisitRangeQuery = Partial<Record<(typeof VISIT_RANGE_QUERY)[number], string>>;
/** The longest period the List view and its export cover, in days: one quarter. */
export const VISIT_RANGE_MAX_DAYS = 92;

/** GET /api/v1/visits/range: visits from one day to another, oldest first, for the List view and payroll checks. */
export interface VisitRange {
  from: string;
  /** VISIT-01: the regions staff work in, for the Region filter (?region=). */
  regions: string[];
  to: string;
  today: string;
  items: VisitSummary[];
  /** In the view shown. */
  total: number;
  page: number;
  pages: number;
  /** Over the whole period; "all" leaves out cancelled visits. */
  counts: VisitCounts;
  /** Over the visits in the view shown. */
  totals: {
    /** Minutes between check-in and check-out, for visits checked out. */
    minutes: number;
    units: number;
  };
}

/** GET /api/v1/visits/:id. Every read is audited (PLAT-03). */
/** D-169: a visit's clinical note as its visit shows it: a link and where it stands, never its words. */
export interface VisitNoteLink {
  id: string;
  state: "draft" | "submitted";
  /** When it was submitted, or last saved for a draft. */
  at: LocalTime;
  by: { id: string; name: string };
}

export interface VisitDetail extends VisitSummary {
  /** D-169: its clinical note; null while nobody started one. */
  note: VisitNoteLink | null;
  /** VISIT-27: what was done, and anything else to say. On the visit only, never in a list. */
  serviceLogDetails: ServiceLogDetails;
  /** VISIT-28: the form the log is written on: the version it was submitted on, or its service's current one while it is open. */
  serviceLogForm: VisitLogForm;
  /** D-169: when its log was last submitted; null until then. */
  submittedAt: LocalTime | null;
  /** D-169: the month ("2026-12") of the invoice the visit is on. Null while it is on none, or for someone who may not read invoices. */
  billedMonth: string | null;
  /** VISIT-10: where a visit at a facility is. `mapped` is false until its address has a map point. */
  facility: { id: string; name: string; mapped: boolean } | null;
  /** Units used are the visit's month's when they are for each month (D-177). */
  authorization: Pick<Authorization, "id" | "number" | "startDate" | "endDate" | "unitsAuthorized" | "unitsApproved" | "unitsUsed" | "unitsPeriod" | "status">;
  checkInMethod: CheckInMethod | null;
  /** The trip that arrived at this visit; null until check-in. */
  trip: VisitTrip | null;
  /** EXP-03: other money spent for the visit, oldest first. */
  expenses: VisitExpense[];
  /** D-164: null while the miles and expenses can change. */
  costsLock: VisitCostsLock | null;
  /** D-175: miles can be added. False when the agency does not pay for them; ones recorded before still show and change. */
  milesPaid: boolean;
  /** A manual check-in's reason, and the consultant's own words (optional). */
  manualReasonCode: ManualReason | null;
  manualReason: string | null;
  /** The visit code's printed ID, e.g. "TK-4F7Q". Never the token. */
  checkInCard: string | null;
  checkInAccuracyMeters: number | null;
  checkOutAccuracyMeters: number | null;
  /** VISIT-02, VISIT-03: metres from where the location check measured: the facility, else the nearest of the client's address and saved places. Null with no fix or no map point. */
  checkInMeters: number | null;
  checkOutMeters: number | null;
  offline: boolean;
  cancelReason: string | null;
  /** The consultant's words on why a flagged visit is still right. */
  explanation: string | null;
  /** Every approval decision, oldest first (APPR-03). */
  history: ApprovalEntry[];
  /** VISIT-08: the behaviors counted or timed in the visit; only those with a count or a time. */
  behaviors: BehaviorTally[];
  /** SCHED-01: the repeating booking this visit came from, and how many of its visits from this one on are still to happen. Null for a visit booked on its own. */
  series: (VisitSeriesRule & { id: string; later: number }) | null;
  /** VISIT-38 (D-180): the day at one location this visit was booked in with other individuals. Null for a visit booked on its own. */
  group: VisitGroup | null;
}

/** VISIT-38: one visit of a day at one location, as the day lists it. Times are the reader's clock. */
export interface VisitGroupVisit {
  id: string;
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  authorizationId: string;
  start: string;
  end: string;
  status: VisitStatus;
}

/** VISIT-38 (D-180): visits booked together, one after another, for several individuals at one place, in order. Cancelled visits are left out. */
export interface VisitGroup {
  id: string;
  facility: { id: string; name: string };
  /** The service every visit of the day is on. */
  serviceId: string;
  day: string;
  visits: VisitGroupVisit[];
}

/** VISIT-08: one target behavior in a visit: how many times it happened, and for how long in all. */
export interface BehaviorTally {
  /** The behavior's name as the client's plan lists it. */
  behavior: string;
  count: number;
  seconds: number;
}
export const BEHAVIOR_MAX_COUNT = 999;
/** A day: the most time one behavior can add up to in a visit. */
export const BEHAVIOR_MAX_SECONDS = 86_400;

/** PUT /api/v1/visits/:id/behavior: the tallies as they stand; the answer is the same shape, with every target behavior. */
export interface VisitBehavior {
  items: BehaviorTally[];
}

/** Where a trip started (EXP-01): the person's start point, the visit or facility session before (Q-29), or none counted. */
/** `typed`: nobody checked in, so no trip was worked out and its miles are typed (D-164). */
export const TRIP_STARTS = ["home", "visit", "session", "none", "typed"] as const;
export type TripStart = (typeof TRIP_STARTS)[number];

/** The trip that arrived at a visit, and the miles claimed for it (EXP-01, EXP-02, EXP-04). */
export interface VisitTrip {
  from: TripStart;
  /** The visit the trip came from, as the phone names clients. Null unless `from` is visit. */
  fromClient: { firstName: string; lastName: string } | null;
  /** The facility the trip came from. Null unless `from` is session. */
  fromFacility: string | null;
  /** Road miles, or null when no route could be worked out. */
  roadMiles: number | null;
  /** The road miles are a straight-line estimate (local development only). */
  estimated: boolean;
  /** The usual commute taken off a first trip from home. */
  commuteMiles: number;
  calculatedMiles: number | null;
  claimedMiles: number;
  editReason: string | null;
  /** The rate on the visit's day in thousandths of a dollar, and what the claimed miles pay in cents. Null with no rate. */
  rateMills: number | null;
  amountCents: number | null;
}

/** What closes a visit's miles and expenses: it is in a payroll file, so nobody may change them (D-164, D-175). */
export type VisitCostsLock = "paid";
/** The office roles that change the miles and expenses of anyone's visit (EXP-02, EXP-03, D-164). */
export const VISIT_COSTS_OFFICE_ROLES = ["owner", "operations", "bcba"] as const satisfies readonly StaffRole[];

/** PUT /api/v1/visits/:id/mileage (EXP-02): different miles with a reason. The worked-out miles, none, or miles where none were worked out need no reason. */
export interface MileageClaim {
  claimedMiles: number;
  reason?: string;
}

/** A phone's location at check-in or check-out. Kept for verification and mileage only. */
export interface GeoPoint {
  lat: number;
  lng: number;
  accuracyMeters: number;
}

/**
 * POST /api/v1/visits/:id/check-in (VISIT-02, VISIT-05, VISIT-10). Only the
 * visit's own consultant. `token` is what the visit code's QR code holds, never
 * a name. "site" is a visit at a facility: no card, the point is checked
 * against the facility's address.
 * `point` is null when the phone gave no location: the visit is flagged.
 */
export interface CheckInRequest {
  method: "qr" | "manual" | "site";
  token?: string;
  reason?: ManualReason;
  /** Optional words for the supervisor on a manual check-in, at most 500 characters. */
  note?: string;
  point: GeoPoint | null;
  /** The phone's clock, ISO 8601, to catch a wrong clock (CLOCK_SKEW). */
  deviceTime: string;
}

/**
 * GET /api/v1/me/visits/:id: one of the signed-in consultant's own visits, as
 * the visit, check-in and check-out screens show it. Another person's visit is
 * not found.
 */
export interface MyVisit extends MyVisitContext {
  visit: VisitDetail;
  /** When the person last submitted its service log; null until then. */
  submittedAt: LocalTime | null;
  /** Who reviews the person's visits: their supervisor, when they have one. */
  reviewer: { id: string; name: string } | null;
  /** The agency's limits the screens explain against. */
  limits: { gpsAccuracyMeters: number; scheduleWindowMinutes: number; mileageFlagPercent: number };
  /** Minutes from the scheduled start to now: negative is early. */
  minutesFromStart: number;
  /** After check-in: minutes so far (to check-out once checked out), and the units that makes. */
  minutesSoFar: number | null;
  unitsSoFar: number | null;
  /** The address the visit is checked against (the client's home, or the facility for a visit there) is on the map. */
  addressOnMap: boolean;
  /** VISIT-22: null once checked in. */
  placeCheck: PlaceCheck | null;
  /** The steps of the client's final plan for this kind of service, to follow during the visit. */
  plan: { id: string; version: number; title: string; steps: PlanStep[] } | null;
  /** VISIT-08: every target behavior of the client's final plans, with what is counted so far. Empty when the plans list none. */
  behaviors: BehaviorTally[];
  /** GOAL-02: the client's active goals for this visit's service, with what is taken so far. */
  goals: VisitGoal[];
}

/** POST /api/v1/visits/:id/check-out. Works out units and the last checks. */
/** EXP-03: what a visit's other expenses can be for. */
export const EXPENSE_CATEGORIES = ["parking", "tolls", "supplies", "meal", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
/** The most one expense can be: $1,000. */
export const EXPENSE_MAX_CENTS = 100_000;
/** A receipt photo or PDF: at most 10 MB. */
export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
export interface VisitExpense {
  id: string;
  category: ExpenseCategory;
  amountCents: number;
  /** What it was for; required for "other". Never a client's name. */
  note: string | null;
  /** The receipt, opened through GET /api/v1/expenses/:id/receipt. */
  receipt: { type: string; bytes: number } | null;
}

/** VISIT-06: what the phone can save with no signal and send later. Signing and mileage changes need a connection. */
export const SYNC_KINDS = ["check_in", "check_out", "note", "behavior", "session_check_in", "session_check_out", "goals", "log"] as const;
export type SyncKind = (typeof SYNC_KINDS)[number];
/** One saved action: the request it would have sent, and the phone's clock when it happened. */
export interface SyncItem {
  /** Made on the phone; the result names it. */
  id: string;
  kind: SyncKind;
  visitId: string;
  /** The phone's clock when it happened, ISO 8601. */
  at: string;
  /** The body the online request sends: CheckInRequest, CheckOutRequest, or { answers }. */
  body: object;
}
/** POST /api/v1/sync/batch. Items in the order they happened. */
export interface SyncBatch {
  /** The phone's clock as it sends, to work out how far off it is. */
  deviceNow: string;
  items: SyncItem[];
}
/** sent: done. refused: the server will not take it, with why. later: not tried yet; send it again. */
export interface SyncItemResult {
  id: string;
  status: "sent" | "refused" | "later";
  error: string | null;
  /**
   * VISIT-11: why, as a code the phone shows in its own language: FUTURE_TIME,
   * TOO_OLD and NOT_FOUND from the sync itself, else the refusing route's error
   * code (VALIDATION, DUPLICATE, ...). Null when it was not refused.
   */
  code: string | null;
}

export interface CheckOutRequest {
  point: GeoPoint | null;
  deviceTime: string;
}

/** What a reviewer, or the auto-approval rule, decided about a visit. Rows are never changed. */
export const APPROVAL_DECISIONS = ["approved", "auto_approved", "sent_back", "reopened"] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

export interface ApprovalEntry {
  decision: ApprovalDecision;
  comment: string | null;
  /** Who decided. Null for an automatic approval, and until sign-in names the person. */
  by: { id: string; name: string } | null;
  at: LocalTime;
}

/** The views of the approvals page. `all` is every service log: not submitted, in review, sent back, approved and billed, however old (D-139). */
/** `todo`: the visit happened and has no submitted log, so it can't be billed (D-146). `approved`: approved by a person or automatically, billed or not (D-157). */
export const APPROVAL_VIEWS = ["all", "review", "todo", "sent_back", "approved", "auto"] as const;
export type ApprovalView = (typeof APPROVAL_VIEWS)[number];
/** What the office can sort service logs by (D-155). `waiting` only sorts To review. `status` runs from what is still to do to what is done. */
export const APPROVAL_SORTS = ["visit", "client", "service", "staff", "status", "waiting"] as const;
export type ApprovalSort = (typeof APPROVAL_SORTS)[number];
/** What each view starts with: the newest first, or what waits longest first. */
export const APPROVAL_SORT_START = { all: "-visit", review: "-waiting", todo: "visit", sent_back: "visit", approved: "-visit", auto: "-visit" } as const satisfies Record<ApprovalView, string>;
export const approvalSorts = (view: ApprovalView): ApprovalSort[] => APPROVAL_SORTS.filter((k) => k !== "waiting" || view === "review");
/** The query keys GET /api/v1/approvals reads, also the approvals page's URL. Never a client name. */
export const APPROVAL_LIST_QUERY = ["view", "month", "service", "staff", "client", "who", "sort", "size", "page"] as const;
export type ApprovalListQuery = Partial<Record<(typeof APPROVAL_LIST_QUERY)[number], string>>;
/**
 * D-169: the status filter of Visits, where a visit and its service log are one row. `all` hides nothing, cancelled ones
 * too. `todo`: it happened and has no submitted log. `approved` holds the billed ones too, as the hours do.
 */
export const VISIT_PAGE_VIEWS = ["all", "booked", "now", "todo", "review", "sent_back", "approved", "auto", "billed", "missed", "cancelled"] as const;
export type VisitPageView = (typeof VISIT_PAGE_VIEWS)[number];
/** What waits runs oldest first; the rest newest first. */
export const visitPageStart = (view: VisitPageView): string => (view === "review" ? "-waiting" : view === "todo" || view === "sent_back" || view === "booked" ? "visit" : "-visit");
export const visitPageSorts = (view: VisitPageView): ApprovalSort[] => approvalSorts(view === "review" ? "review" : "all");
/** The query keys GET /api/v1/visits/list reads, also the address of Visits. Never a client name. */
export const VISIT_PAGE_QUERY = [...APPROVAL_LIST_QUERY, "region"] as const;
export type VisitPageQuery = Partial<Record<(typeof VISIT_PAGE_QUERY)[number], string>>;
/** GET /api/v1/visits/list: every visit with where its service log stands. */
export interface VisitPage extends Omit<ApprovalList, "counts"> {
  counts: Record<VisitPageView, number>;
  /** VISIT-01: the regions staff work in, for the Region filter. */
  regions: string[];
}
/** POST /api/v1/approvals/search and /me/service-logs/search: a name or a UCI. The words go in the body, never a URL. */
export interface ServiceLogSearch {
  q: string;
}
/**
 * D-161: the record a list of service logs is about. facility and center: the people there now, and the authorizations of
 * that center. customer: the people at the community partners this private-pay customer pays for.
 */
export const SERVICE_LOG_SCOPES = ["client", "staff", "facility", "center", "customer"] as const;
export type ServiceLogScope = { of: (typeof SERVICE_LOG_SCOPES)[number]; id: string };
/** POST /api/v1/approvals/list and /me/service-logs/list: the list by the words typed: a name, a UCI, the consultant, the service or what was done. */
export type ServiceLogListSearch = ApprovalListQuery & { facility?: string; center?: string; customer?: string; q: string };
/** An individual with a service log, to narrow the list to (D-154). */
export type ServiceLogPerson = VisitSummary["client"];
/** The first ones that match, by name. */
export interface ServiceLogPeople {
  people: ServiceLogPerson[];
}
export const SERVICE_LOG_PEOPLE_MAX = 6;

/** What the notice pill of Service logs groups by: no submitted log, and sent back. */
export const SERVICE_LOG_NOTICES = ["todo", "sent_back"] as const;
export type ServiceLogNoticeKey = (typeof SERVICE_LOG_NOTICES)[number];
export interface ServiceLogNotice {
  key: ServiceLogNoticeKey;
  /** Every visit in the group, so the pill knows what is new since it was dismissed. Its length is the count. */
  ids: string[];
  /** The ones waiting longest, at most SERVICE_LOG_NOTICE_ROWS. comment: what was asked when it was sent back. */
  items: { visit: VisitSummary; comment: string | null }[];
}
/** GET /api/v1/approvals/attention and /me/service-logs/attention (D-154): what needs a look, in any month. An empty group is left out. */
export interface ServiceLogAttention {
  /** Logs waiting for review: the reader's to decide on in the office, the person's own in the consultant app. */
  review: number;
  groups: ServiceLogNotice[];
}
export const SERVICE_LOG_NOTICE_ROWS = 5;
/** How far back the auto-approved view looks. */
export const AUTO_APPROVED_DAYS = 7;

export interface ApprovalItem extends VisitSummary {
  /** The latest decision, if any: the send-back comment, or when it was approved automatically. */
  last: ApprovalEntry | null;
}

/** GET /api/v1/approvals. Every read is audited (PLAT-03). */
export interface ApprovalList {
  items: ApprovalItem[];
  counts: Record<ApprovalView, number>;
  /** `all` only: the page shown, and how many there are in all. The other views come whole, on page 1. */
  page: number;
  total: number;
  /** The reader's own visits waiting for someone else's review: they are not in `items` or `counts` (APPR-02). */
  ownWaiting: number;
  /** The individual asked for (?client=), to name on screen; null when none is, or it is not theirs to see. */
  client: ServiceLogPerson | null;
}

/** POST /api/v1/visits/:id/approve, /send-back and /reopen. */
export interface ApprovalInput {
  comment?: string;
}

/** POST /api/v1/visits and PATCH /api/v1/visits/:id. Times are the agency's local day and time. */
export interface VisitInput {
  clientId?: string;
  authorizationId?: string;
  staffId?: string;
  day?: string;
  start?: string;
  end?: string;
  location?: VisitLocation;
  /** VISIT-10: needed when the location is a facility; ignored otherwise. */
  facilityId?: string | null;
  /** VISIT-37: the exact location, for the booking and its service log. Sent, `location` and `facilityId` are not needed. */
  place?: ServiceLogLocationInput;
  /** VISIT-37: what is already written on the service log. */
  details?: ServiceLogDetails;
  /** VISIT-37: save after ALREADY_BOOKED: it is not the visit the individual already has then. */
  different?: boolean;
  status?: "cancelled";
  cancelReason?: string;
  /** AUTH-05: book anyway after a NEEDS_OK warning (outside the authorization's dates, or past its units). */
  acknowledge?: boolean;
  /** SCHED-01: a change or cancel to this visit only ("one", the default), or to it and the series' later visits still to happen. */
  scope?: VisitChangeScope;
}

/** The details of a 409 ALREADY_BOOKED (VISIT-37): the visit the individual already has at that time. */
export interface BookedVisit {
  visitId: string;
  staff: { id: string; name: string };
  start: LocalTime;
  end: LocalTime;
}

// SCHED-01 to SCHED-04 (D-68, D-80): visits that repeat, and when staff and clients are available.

/** Days of the week as ISO numbers: 1 is Monday, 7 is Sunday. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export type Weekday = (typeof WEEKDAYS)[number];
/** SCHED-01: a series repeats every 1 to 4 weeks, and makes visits at most this many weeks ahead of its first day. */
export const SERIES_EVERY = [1, 2, 3, 4] as const;
export type SeriesEvery = (typeof SERIES_EVERY)[number];
export const SERIES_MAX_WEEKS = 26;
/** SCHED-01: whether a change or cancel is for one visit or for it and the series' later ones. */
export const VISIT_CHANGE_SCOPES = ["one", "later"] as const;
export type VisitChangeScope = (typeof VISIT_CHANGE_SCOPES)[number];
/** SCHED-01: how a series ends: on a day, or after a number of visits. */
export const SERIES_ENDS = ["until", "count"] as const;
export type SeriesEnd = (typeof SERIES_ENDS)[number];

/** SCHED-01: the rule a repeating booking follows. Times are the reader's clock, as for one visit. */
export interface VisitSeriesRule {
  weekdays: Weekday[];
  every: SeriesEvery;
  firstDay: string;
  /** The last day it may make a visit on; null when it ends after a count. */
  untilDay: string | null;
  /** How many visits it makes; null when it ends on a day. */
  count: number | null;
}

/** POST /api/v1/visits/series: book a visit that repeats. */
export interface VisitSeriesInput {
  clientId: string;
  authorizationId: string;
  staffId: string;
  /** The first day it may make a visit on. */
  day: string;
  start: string;
  end: string;
  location?: VisitLocation;
  facilityId?: string | null;
  /** VISIT-37: the exact location, as for one visit. */
  place?: ServiceLogLocationInput;
  weekdays: Weekday[];
  every: SeriesEvery;
  until?: string | null;
  count?: number | null;
  /** SCHED-02: book the dates that pass, after the NEEDS_OK list of skipped dates and warnings. */
  acknowledge?: boolean;
}

/** SCHED-02: why a date in a series is not booked. */
export const SERIES_SKIP_REASONS = ["past", "auth_dates", "auth_units", "holiday", "clash", "time_off"] as const;
export type SeriesSkipReason = (typeof SERIES_SKIP_REASONS)[number];

/** The answer to POST /api/v1/visits/series once booked. */
export interface VisitSeriesResult {
  seriesId: string;
  /** The first visit made, to open. */
  firstVisitId: string;
  made: number;
  skipped: Array<{ day: string; reason: SeriesSkipReason }>;
}

/** VISIT-38: the most visits one day at one location may hold. */
export const VISIT_GROUP_MAX = 40;
/** VISIT-38: the lengths offered for a visit of the day, in minutes. */
export const VISIT_GROUP_LENGTHS = [15, 30, 45, 60, 90, 120] as const;
/** VISIT-38: a change to one visit of a day at one location, or to the whole day. */
export const VISIT_GROUP_SCOPES = ["one", "day"] as const;
export type VisitGroupScope = (typeof VISIT_GROUP_SCOPES)[number];

/**
 * POST /api/v1/visits/groups (VISIT-38, D-180): several individuals at one location, one visit each, in the order given.
 * PATCH /api/v1/visits/groups/:id changes the whole day: a row with `visitId` is a visit already in it, one without is
 * added, and a visit of the day left out is cancelled. A visit that started keeps its times.
 */
export interface VisitGroupInput {
  staffId: string;
  facilityId: string;
  day: string;
  rows: Array<{ visitId?: string; clientId: string; authorizationId: string; start: string; end: string }>;
  /** As for one visit: book anyway after the NEEDS_OK list of warnings. */
  acknowledge?: boolean;
}

/** The answer to a VisitGroupInput. `made`: how many visits were booked or changed. */
export interface VisitGroupResult {
  groupId: string;
  firstVisitId: string;
  made: number;
}

/** SCHED-03: one stretch of a weekday, on the agency's clock (D-80). */
export interface AvailabilityWindow {
  weekday: Weekday;
  /** "09:00" */
  starts: string;
  ends: string;
}

/** SCHED-04: a client's times are ones that suit them, or ones to avoid. */
export const CLIENT_AVAILABILITY_KINDS = ["suits", "avoid"] as const;
export type ClientAvailabilityKind = (typeof CLIENT_AVAILABILITY_KINDS)[number];
export interface ClientAvailabilityWindow extends AvailabilityWindow {
  kind: ClientAvailabilityKind;
}
/** At most this many stretches a week, for a person or a client. */
export const AVAILABILITY_MAX_WINDOWS = 28;

/** GET and PUT /api/v1/staff/:id/availability and /api/v1/me/availability (SCHED-03). PUT replaces the whole week. Empty: no hours set, so nothing is checked. */
export interface StaffAvailability {
  windows: AvailabilityWindow[];
  /** The agency's zone the times are on (D-80), as an IANA name. */
  zone: string;
}

/** GET and PUT /api/v1/settings/facilities/:id/hours (D-127). PUT replaces the whole week. Empty: open at any time, so nothing is checked. */
export interface FacilityHours {
  windows: AvailabilityWindow[];
  zone: string;
}

/** GET and PUT /api/v1/clients/:id/availability (SCHED-04). */
export interface ClientAvailability {
  windows: ClientAvailabilityWindow[];
  zone: string;
}

// TIME-01 to TIME-04 (D-70): paid time outside visits.

/** TIME-01: Tendline's first kinds of time outside visits. Each agency may rename them, switch them off or add its own. */
export const DEFAULT_TIME_KINDS = ["program_planning", "report_writing", "admin", "training", "meeting"] as const;
export type DefaultTimeKind = (typeof DEFAULT_TIME_KINDS)[number];
/** The earning code each default kind starts with, until the agency sets its payroll's own (Q-09). */
export const DEFAULT_TIME_EARNING_CODES: Record<DefaultTimeKind, string> = { // slop-ok: payroll earning codes, not words
  program_planning: "PLANNING",
  report_writing: "REPORTS",
  admin: "ADMIN",
  training: "TRAINING",
  meeting: "MEETING",
};
/** TIME-03: logged, approved, or sent back to fix. */
export const TIME_ENTRY_STATUSES = ["submitted", "approved", "sent_back"] as const;
export type TimeEntryStatus = (typeof TIME_ENTRY_STATUSES)[number];
/** D-139: a view of everything goes back to the start, so it comes a page at a time (`?page=`). */
export const ALL_VIEW_PAGE = 50;
/** TIME-03: the review list's views. */
export const TIME_REVIEW_VIEWS = ["all", "waiting", "sent_back", "approved"] as const;
/** D-103: the lists of the office's Time and mileage. D-159: it starts on the first. */
export const TIME_PAGE_TABS = ["team", "approve", "miles", "mine"] as const;
export type TimePageTab = (typeof TIME_PAGE_TABS)[number];
export type TimeReviewView = (typeof TIME_REVIEW_VIEWS)[number];
/** D-159: ?sort= of the review list, which starts by person, each person's oldest day first. */
export const TIME_REVIEW_SORTS = ["person", "day", "length"] as const;
export type TimeReviewSort = (typeof TIME_REVIEW_SORTS)[number];
export const TIME_REVIEW_SORT_START = "person";
/** ?sort= of the team's week and of the team's miles; both start by name. */
export const TEAM_WEEK_SORTS = ["name", "visits", "other", "total"] as const;
export type TeamWeekSort = (typeof TEAM_WEEK_SORTS)[number];
export const TEAM_TRAVEL_SORTS = ["name", "trips", "miles", "mileage", "expenses", "total"] as const;
export type TeamTravelSort = (typeof TEAM_TRAVEL_SORTS)[number];
export const TEAM_SORT_START = "name";
/** TIME-01: an entry lasts at most this long. */
export const TIME_ENTRY_MAX_HOURS = 16;
/** TIME-01: time is logged for today or up to this many days back. */
export const TIME_ENTRY_DAYS_BACK = 31;
export const TIME_NOTE_MAX = 500;

/** TIME-01: one of the agency's kinds. `code` is set for a default kind; `name` and `nameEs` are null until the agency renames it. */
export interface TimeKind {
  id: string;
  code: DefaultTimeKind | null;
  name: string | null;
  nameEs: string | null;
  earningCode: string;
  active: boolean;
}

/** POST /api/v1/settings/time-kinds and PATCH /api/v1/settings/time-kinds/:id. A kind of the agency's own needs a name. */
export interface TimeKindInput {
  name?: string | null;
  nameEs?: string | null;
  earningCode?: string;
  active?: boolean;
}

/** TIME-01: an entry of time outside visits, on the agency's clock. */
export interface TimeEntry {
  id: string;
  staff: { id: string; name: string };
  kind: TimeKind;
  /** The client the work was for, when it was for one. Null too when the reader may not see that client. */
  client: { id: string; name: string } | null;
  day: string;
  start: string;
  end: string;
  minutes: number;
  note: string | null;
  status: TimeEntryStatus;
  decided: { by: { id: string; name: string } | null; on: string; note: string | null } | null;
  /** TIME-04: the pay period that paid it. A paid entry can't change. */
  paid: boolean;
}

/** POST /api/v1/me/time and PATCH /api/v1/me/time/:id. A change to an entry sent back sends it again. */
export interface TimeEntryInput {
  kindId: string;
  /** Optional: one of the clients the person may see. */
  clientId?: string | null;
  day: string;
  start: string;
  end: string;
  note?: string | null;
}

/** GET /api/v1/me/time: the person's own entries from TIME_ENTRY_DAYS_BACK days ago, newest first, and the kinds they may log. */
export interface MyTime {
  items: TimeEntry[];
  kinds: TimeKind[];
  /** The active clients the person may name on an entry (their own, by client scope), by name. */
  clients: Array<{ id: string; name: string }>;
  /** This week, Monday to Sunday, minutes logged (not sent back). */
  weekMinutes: number;
  today: string;
  /** TIME-01 (D-101): the week asked for (`?week=`, any day in it), or this week. */
  week: MyWeek;
  /** TIME-03: every entry of theirs sent back and not fixed yet, whatever its week, newest first. */
  sentBack: TimeEntry[];
  /** Who approves their time: their supervisor. Null: the office does. */
  supervisor: { id: string; name: string } | null;
}

/** TIME-01 (D-101): a visit or facility session the person checked in to, in the week. */
export interface WeekVisit {
  id: string;
  kind: "visit" | "session";
  /** The client's full name, or the facility's name. */
  name: string;
  /** A visit's service, as the agency names it. Null for a session. */
  serviceName: string | null;
  /** A session's service. Null for a visit. */
  sessionService: PrivatePayService | null;
  day: string;
  start: string;
  /** The check-out time; null while it is under way. */
  end: string | null;
  /** The check-out's day when it is not the check-in's day. */
  endDay: string | null;
  /** Minutes from check-in to check-out, or to now while it is under way. */
  minutes: number;
}

/** TIME-01 (D-101): one week of a person's hours: the visits and sessions they worked, and their other work. */
export interface MyWeek {
  /** The week's Monday. */
  monday: string;
  /** The earliest Monday the page goes back to. */
  first: string;
  /** This week's Monday: the page goes no later. */
  current: string;
  visits: WeekVisit[];
  /** Other work in the week, newest first. */
  entries: TimeEntry[];
  visitMinutes: number;
  /** Other work's minutes, not counting time sent back. */
  otherMinutes: number;
}

/** TIME-01 (D-101): how many weeks back the Time page goes. */
export const TIME_WEEKS_BACK = 52;

/** GET /api/v1/time?view&staff: entries for the reader to review (TIME-03). Never the reader's own. */
export interface TimeReview {
  items: TimeEntry[];
  counts: Record<TimeReviewView, number>;
  /** How many the view and the person match, on every page. */
  total: number;
  /** The page shown: with ?size= (D-159) of any view, else of the `all` view (D-139). */
  page: number;
  /** D-103: the pay period open now; null when there is none. */
  period: OpenPayPeriod | null;
  /** The people whose time the reader reviews, for the filter, with who approves for them (D-103). */
  people: Array<{ id: string; name: string; supervisor: { id: string; name: string } | null }>;
}

/** POST /api/v1/time/:id/send-back. */
export interface TimeSendBack {
  note: string;
}

/** TIME-03 (D-103): POST /api/v1/time/approve, several entries at once. */
export interface TimeApproveMany {
  ids: string[];
}

/** TIME-03 (D-103): the most entries one press approves. */
export const TIME_APPROVE_MAX = 100;

/** The pay period open now, for "the pay period closes ...". */
export interface OpenPayPeriod {
  startsOn: string;
  endsOn: string;
}

/** A person whose time the reader approves, with their supervisor. */
export interface TimePerson {
  id: string;
  name: string;
  roles: StaffRole[];
  supervisor: { id: string; name: string } | null;
}

/** TIME-01, TIME-03 (D-103): one person's row in the office's week. */
export interface TeamWeekRow extends TimePerson {
  /** Monday to Sunday: minutes of visits, sessions and other work (not sent back), and whether approved time off covers the whole day. */
  days: Array<{ minutes: number; off: boolean }>;
  visitMinutes: number;
  otherMinutes: number;
  /** Their entries in the week waiting for approval, and those sent back. */
  waiting: number;
  sentBack: number;
}

/** GET /api/v1/time/team: the week of everyone whose time the reader approves. */
export interface TeamWeek {
  monday: string;
  first: string;
  current: string;
  today: string;
  people: TeamWeekRow[];
  /** The supervisors with someone in the list, for the team filter. */
  teams: Array<{ id: string; name: string }>;
}

/** GET /api/v1/time/people/:id: one person's week, as the consultant app shows their own. */
export interface PersonWeek {
  person: TimePerson;
  week: MyWeek;
  today: string;
}

/** D-161: one line of a person's time: a day's visits and sessions together, or one entry of other work. */
export type PersonTimeRow =
  | { kind: "visits"; day: string; minutes: number; visits: number; sessions: number; /** Logs still to submit or sent back, and those that wait for review. */ todo: number; review: number }
  | { kind: "entry"; day: string; minutes: number; entry: TimeEntry };
/** GET /api/v1/time/people/:id/days: their time over the last PERSON_TIME_DAYS days, newest first. */
export interface PersonTime {
  today: string;
  items: PersonTimeRow[];
}
export const PERSON_TIME_DAYS = 90;
export const PERSON_TIME_SORTS = ["day", "hours", "status"] as const;
export type PersonTimeSort = (typeof PERSON_TIME_SORTS)[number];
export const PERSON_TIME_SORT_START = "-day";

/** GET /api/v1/time/:id: one entry, with the rest of that person's day around it. */
export interface TimeEntryView {
  entry: TimeEntry;
  supervisor: { id: string; name: string } | null;
  /** The day's visits and sessions. */
  visits: WeekVisit[];
  /** The day's entries of other work, this one too. */
  entries: TimeEntry[];
}

/** EXP-05 (D-103): one person's month of mileage and expenses in the office's list. */
export interface TeamTravelRow {
  id: string;
  name: string;
  roles: StaffRole[];
  trips: number;
  miles: number;
  mileageCents: number;
  expensesCents: number;
  /** Visits whose changed miles their review has still to check (EXP-02). */
  toCheck: number;
  /** No start place on the staff record, so a first trip from home can't be worked out (EXP-01). */
  noStart: boolean;
}

/** GET /api/v1/travel/team. */
export interface TeamTravel {
  month: string;
  today: string;
  people: TeamTravelRow[];
  totals: { trips: number; miles: number; mileageCents: number; expensesCents: number };
  rateMills: number | null;
  /** The day today's rate took effect. */
  rateSince: string | null;
  /** D-175: the agency pays for miles. */
  milesPaid: boolean;
}

/** GET /api/v1/travel/people/:id: one person's month, as the consultant app shows their own. */
export interface PersonTravel extends MyTravel {
  person: TimePerson & { noStart: boolean };
  /** EXP-02: how far over the worked-out miles a change goes before the visit's review checks it. */
  flagPercent: number;
}

// PTO-01 to PTO-05 (D-74, D-112): time off. Requests and decisions, no balances.

/** PTO-01: Tendline's first kinds of time off. Each agency may rename them, switch them off or add its own. */
export const DEFAULT_TIME_OFF_KINDS = ["vacation", "sick", "personal", "unpaid"] as const;
export type DefaultTimeOffKind = (typeof DEFAULT_TIME_OFF_KINDS)[number];
/** Whether each default kind is paid, and the earning code it starts with (Q-09). */
export const DEFAULT_TIME_OFF_PAY: Record<DefaultTimeOffKind, string | null> = { // slop-ok: payroll earning codes, not words
  vacation: "PTO",
  sick: "SICK",
  personal: "PTO",
  unpaid: null,
};
/** PTO-02: asked, approved, declined, or taken back by the person. */
export const TIME_OFF_STATUSES = ["requested", "approved", "declined", "withdrawn"] as const;
export type TimeOffStatus = (typeof TIME_OFF_STATUSES)[number];
/** PTO-02: the review list's views. */
export const TIME_OFF_REVIEW_VIEWS = ["all", "waiting", "approved", "declined"] as const;
export type TimeOffReviewView = (typeof TIME_OFF_REVIEW_VIEWS)[number];
/** D-159: ?sort= of the requests, and of the reader's own. What waits starts with the first day that comes first, the rest with the newest. */
export const TIME_OFF_SORTS = ["person", "days", "kind", "hours", "status"] as const;
export type TimeOffSort = (typeof TIME_OFF_SORTS)[number];
export const timeOffSortStart = (view: TimeOffReviewView | "mine"): string => (view === "waiting" ? "days" : "-days");
/** PTO-01: one request covers at most this many days. */
export const TIME_OFF_MAX_DAYS = 93;
/** PTO-01: a request can start up to this many days back (a sick day asked for afterwards). */
export const TIME_OFF_DAYS_BACK = 31;

/** PTO-01: one of the agency's kinds of time off. A paid kind has an earning code. */
export interface TimeOffKind {
  id: string;
  code: DefaultTimeOffKind | null;
  name: string | null;
  nameEs: string | null;
  paid: boolean;
  earningCode: string | null;
  active: boolean;
}

/** POST /api/v1/settings/time-off-kinds and PATCH /api/v1/settings/time-off-kinds/:id. */
export interface TimeOffKindInput {
  name?: string | null;
  nameEs?: string | null;
  paid?: boolean;
  earningCode?: string | null;
  active?: boolean;
}

/** PTO-01: a request for time off. Days and times on the agency's clock. */
export interface TimeOff {
  id: string;
  staff: { id: string; name: string };
  kind: TimeOffKind;
  firstDay: string;
  lastDay: string;
  /** Part of one day, HH:MM to HH:MM; null for whole days. */
  part: { start: string; end: string } | null;
  note: string | null;
  status: TimeOffStatus;
  decided: { by: { id: string; name: string } | null; on: string; note: string | null } | null;
  /** PTO-05: the hours it pays (0 for an unpaid kind): the person's scheduled hours on each day that is not a holiday (D-112), or the part of the day. */
  hours: number;
  /** PTO-05: a day of it is in an exported pay period, so it can't change. */
  paid: boolean;
  /** PTO-03: the person's visits still booked in it, for the office to move. Never a client. */
  toMove: Array<{ id: string; day: string; start: string }>;
}

/** POST /api/v1/me/time-off. Part of a day: first and last day the same, with start and end. */
export interface TimeOffInput {
  kindId: string;
  firstDay: string;
  lastDay: string;
  start?: string | null;
  end?: string | null;
  note?: string | null;
}

/** GET /api/v1/me/time-off: the person's own requests, newest first, and the kinds they may ask for. */
export interface MyTimeOff {
  items: TimeOff[];
  kinds: TimeOffKind[];
  today: string;
  /** The agency's zone, which the days and times are on. */
  zone: string;
}

/** GET /api/v1/time-off?view: requests for the reader to decide (PTO-02). Never the reader's own. */
export interface TimeOffReview {
  items: TimeOff[];
  counts: Record<TimeOffReviewView, number>;
  /** Everyone with a request the reader decides, for the person filter. */
  people: { id: string; name: string }[];
  /** How many the view and the person match, on every page. */
  total: number;
  /** The page shown: with ?size= (D-159) of any view, else of the `all` view (D-139). */
  page: number;
}

/** POST /api/v1/time-off/:id/approve and /decline. A decline needs the reason. */
export interface TimeOffDecision {
  note?: string | null;
}

/** PTO-04: one person off on one day. */
export interface TimeOffDayEntry {
  staff: { id: string; name: string };
  part: { start: string; end: string } | null;
  kind: TimeOffKind;
}

/** GET /api/v1/time-off/calendar?month=YYYY-MM: approved time off, by day, for those who decide it. */
export interface TimeOffCalendar {
  month: string;
  /** Only days with someone off, in order. */
  days: Array<{ day: string; off: TimeOffDayEntry[] }>;
  today: string;
}

/**
 * GET /api/v1/time-off/who-is-off?from&to (CONTENT-09's company calendar, PTO-04):
 * approved time off in at most 62 days, for any signed-in staff member. Names only:
 * never the kind, the note or the decision.
 */
export interface WhoIsOff {
  items: Array<{ staff: { id: string; name: string }; firstDay: string; lastDay: string; part: { start: string; end: string } | null }>;
}

/** GET /api/v1/visits/options: who and what a new visit can be booked for. */
export interface VisitOptions {
  clients: Array<{
    id: string;
    firstName: string;
    lastName: string;
    uci: string | null;
    /** The client's own facility, offered first for a visit there. */
    facilityId: string | null;
    /** Whether a home address is on file: without one, a visit at home has nothing to check the phone's location against. */
    homeOnFile: boolean;
    /** kind: which service log template the visit uses; null until the service has one. */
    /** unitsLeft: this month's when they are for each month (D-177). */
    /** serviceId: the service it is for, the same for everyone authorized on it (VISIT-38). */
    authorizations: Array<{ id: string; number: string; serviceId: string; serviceName: string; unit: ServiceUnit; startDate: string; endDate: string; unitsLeft: number; unitsPeriod: UnitsPeriod; kind: ClientService | null; regionalCenterId: string | null; facilityId: string | null }>;
    /** SCHED-04: the times that suit the client and the times to avoid, shown while booking. Empty: none set, so nothing is checked. */
    times: ClientAvailabilityWindow[];
  }>;
  staff: Array<{ id: string; name: string; title: string }>;
  /** VISIT-10: the agency's active facilities, with the address check-in is measured from. */
  facilities: Array<{ id: string; name: string; addressLine: string; city: string; phone: string | null; hours: AvailabilityWindow[] }>;
  /** D-80: the agency's zone the clients' times and the facilities' hours are on, when it is not the reader's; null when it is. */
  timesZone: string | null;
  /** VISIT-34, VISIT-37: the service log form of each kind of service, as it is now. */
  logForms: Record<ClientService, ServiceLogForm>;
  /** D-175: the agency pays for miles, so they can be added. */
  milesPaid: boolean;
}

// Plans (CLIENT-02, CLIENT-03, CLIENT-04). Each plan is built from the agency's
// template for its type (tenants/<agency>/templates/plans.json) and keeps a copy
// of that template's sections, so an old version always reads as it was signed.

/** The kinds of plan the platform knows. The agency's template names each one and lists its sections. */
export const PLAN_TYPES = ["crisis", "deescalation", "fbs", "assessment", "progress_report"] as const;
export type PlanType = (typeof PLAN_TYPES)[number];
/**
 * The kinds that are plans someone follows, in PLAN_TYPES order (most important first). An assessment and a
 * progress report are reports: the portal lists them in Documents, never as a plan in use (PORTAL-02).
 */
export const PLAN_IN_USE_TYPES = ["crisis", "deescalation", "fbs"] as const satisfies readonly PlanType[];
/**
 * What a report kind of plan is, as the portal's Documents page names it beside a shared file of the same kind
 * (PORTAL-02). A plan in use (PLAN_IN_USE_TYPES) is not a report: null.
 */
export const PLAN_REPORT_KIND: { [K in PlanType]: K extends (typeof PLAN_IN_USE_TYPES)[number] ? null : DocumentKind } = {
  crisis: null,
  deescalation: null,
  fbs: null,
  assessment: "assessment",
  progress_report: "report",
};
/** draft: being written. signing: sent, waiting for signatures. final: everyone signed; locked. superseded: a newer version is final. */
export const PLAN_STATUSES = ["draft", "signing", "final", "superseded"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
/** The tabs of the plans page. */
export const PLAN_VIEWS = ["all", "action", "due", "drafts"] as const;
export type PlanView = (typeof PLAN_VIEWS)[number];
/** The query keys GET /api/v1/plans reads, also the plans page's URL. Never a client name. */
/** bcba is a staff id, or "me" for the signed-in person's own caseload. */
export const PLAN_LIST_QUERY = ["view", "type", "bcba"] as const;
/** D-159: ?sort= of the plans page. It starts with the review that comes next; a plan with no review day keeps the API's order after them. */
export const PLAN_SORTS = ["client", "plan", "status", "signatures", "due", "updated"] as const;
export type PlanSort = (typeof PLAN_SORTS)[number];
export const PLAN_SORT_START = "due";
export type PlanListQuery = Partial<Record<(typeof PLAN_LIST_QUERY)[number], string>>;
/** How a template section is filled: a paragraph, a list of lines, numbered steps (title, do, say), or labelled rows. */
export const PLAN_SECTION_KINDS = ["text", "list", "steps", "rows"] as const;
export type PlanSectionKind = (typeof PLAN_SECTION_KINDS)[number];
/** Who signs a plan. */
export const SIGNER_ROLES = ["bcba", "supervisor", "guardian", "facility", "consultant", "other"] as const;
export type SignerRole = (typeof SIGNER_ROLES)[number];
/** Roles held by staff. They sign in the app; the others sign in the portal (PORTAL-03) or on paper. */
export const STAFF_SIGNER_ROLES: readonly SignerRole[] = ["bcba", "supervisor", "consultant"];
/** in_app: signed here by the staff member named. paper: signed on paper; staff record the date. portal: signed in the portal by the contact named (PORTAL-03); staff never record it. */
export const SIGN_METHODS = ["in_app", "paper", "portal"] as const;
export type SignMethod = (typeof SIGN_METHODS)[number];
/** A final plan whose review date is this many days away or less is due for review. */
export const PLAN_DUE_DAYS = 30;

/** One section of a plan template. Titles and hints are the agency's own words. */
export interface PlanSectionTemplate {
  key: string;
  title: string;
  kind: PlanSectionKind;
  /** One line under the title that says what goes here. */
  hint?: string;
  /** The plan cannot be sent for signature while this is empty. */
  required?: boolean;
  /** For steps: how many print on the H.E.L.P. card. */
  onCard?: number;
  /** For rows: the client's target behaviors, offered by a clinical note's behaviors field (VISIT-07). */
  targets?: boolean;
  /** D-40: the heading and hint in Spanish, shown to families who read Spanish. */
  es?: { title: string; hint?: string };
}

export interface PlanStep {
  title: string;
  do: string;
  say: string;
}
export interface PlanRow {
  label: string;
  detail: string;
}
export type PlanSectionValue = string | string[] | PlanStep[] | PlanRow[];
/** A plan's words, by section key. */
export type PlanContent = Record<string, PlanSectionValue>;

/** GET /api/v1/plan-templates: the agency's template for each type it uses. */
/** CLIENT-03: what a plan template may hold. Section keys follow the import's rule: lower-case letters, digits and _. */
export const PLAN_TEMPLATE_LIMITS = { name: 120, sections: 20, title: 80, hint: 200, onCard: 6, reviewMonths: 60 } as const;

/** CLIENT-03, PLAT-07: one plan type's template, as Settings: Plan templates shows it. */
export interface PlanTemplateSettings {
  id: string;
  type: PlanType;
  name: string;
  /** D-40: the name families who read Spanish see; null to show the English name. */
  nameEs: string | null;
  sections: PlanSectionTemplate[];
  signerRoles: SignerRole[];
  reviewMonths: number | null;
  /** The day it was last changed, in the agency's time zone. */
  savedOn: string;
  /** Who changed it on this page last; null while it is still as the agency's setup file made it. */
  savedBy: { id: string; name: string } | null;
  /** Plan versions of this type that are not replaced yet: they keep their own sections. */
  plans: number;
}

/** GET /api/v1/settings/plan-templates. */
export interface PlanTemplatesPage {
  templates: PlanTemplateSettings[];
}

/** POST /api/v1/settings/plan-templates (a type's first template) and PUT /api/v1/settings/plan-templates/:type. */
export interface PlanTemplateInput {
  type?: PlanType;
  name: string;
  nameEs: string | null;
  sections: PlanSectionTemplate[];
  /** In signing order. */
  signerRoles: SignerRole[];
  reviewMonths: number | null;
}

export interface PlanTemplate {
  type: PlanType;
  name: string;
  sections: PlanSectionTemplate[];
  /** Who signs a new plan of this type, in signing order. */
  signerRoles: SignerRole[];
  /** Months from final to the next review, or null when the type is never reviewed. */
  reviewMonths: number | null;
}

export interface PlanSigner {
  id: string;
  role: SignerRole;
  name: string;
  /** Set when the signer is a staff member. */
  staffId: string | null;
  /** Set when the signer is one of the client's contacts. */
  contactId: string | null;
  /** The contact can sign in the portal now: they were invited and still are. */
  portal: boolean;
  signedOn: string | null;
  method: SignMethod | null;
  /** PORTAL-03: signed in the portal with their typed name and no drawing. */
  typed: boolean;
}

/** One row of the plans page. */
export interface PlanSummary {
  id: string;
  type: PlanType;
  /** The template's name when the plan was made: "Crisis Prevention & Intervention Plan". */
  title: string;
  version: number;
  status: PlanStatus;
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  bcba: { id: string; name: string } | null;
  signatures: { signed: number; total: number };
  updatedAt: LocalTime;
  sentOn: string | null;
  finalOn: string | null;
  /** When a final plan is next reviewed. */
  reviewDue: string | null;
  /**
   * CLIENT-02: a draft waiting for a supervisor review, else null. forMe: the signed-in person is the reviewer.
   * from: who asked; askedOn: the agency's day they asked.
   */
  reviewWaiting: { forMe: boolean; reviewer: string; from: string | null; askedOn: string } | null;
  /** CLIENT-02: a draft the supervisor sent back, not yet asked again: who sent it back. Else null. */
  sentBack: { reviewer: string } | null;
  /** CLIENT-02: the newest open change request from a portal signer, else null. */
  changeRequest: { from: string; role: SignerRole; askedOn: string } | null;
}

/** CLIENT-02, PORTAL-03: a signer's request for a change, asked in the portal. */
export interface PlanChangeRequest {
  id: string;
  /** The signer's name and role on this plan. */
  from: string;
  role: SignerRole;
  note: string;
  askedOn: string;
  answeredOn: string | null;
  answeredBy: string | null;
}

/** The longest note a family can send with a change request. */
export const PLAN_CHANGE_NOTE_MAX = 1000;

/** GET /api/v1/plans. Every read is audited (PLAT-03). */
export interface PlanList {
  items: PlanSummary[];
  counts: Record<PlanView, number>;
  /** Current plans of each type, for the side list. */
  byType: Record<PlanType, number>;
  /** The agency's today, for "due in 12 days". */
  today: string;
}

/** GET /api/v1/plans/to-sign (CLIENT-02): plans out for signature that wait for the signed-in person, oldest sent first. */
export interface PlansToSign {
  items: PlanSummary[];
}
/** GET /api/v1/plans/to-review (CLIENT-02): drafts waiting for the signed-in person's review, oldest asked first. */
export interface PlansToReview {
  items: PlanSummary[];
}

/** GET /api/v1/plans/:id. Every read is audited (PLAT-03). */
export interface PlanDetail extends PlanSummary {
  regionalCenter: string;
  sections: PlanSectionTemplate[];
  content: PlanContent;
  signers: PlanSigner[];
  /** The version this one was started from, to mark what changed. */
  previous: { id: string; version: number; status: PlanStatus; content: PlanContent } | null;
  /** Every version for this client and type, newest first. */
  versions: Array<{ id: string; version: number; status: PlanStatus; createdOn: string; finalOn: string | null; signers: number }>;
  /** The newest version, when this one is not it. */
  latestId: string | null;
  /** Who the template says signs this type, for the signers form. */
  suggestedSigners: SignerRole[];
  /** CLIENT-02: the optional supervisor review of a draft; null when nobody was asked. */
  review: PlanReview | null;
  /** CLIENT-02, PORTAL-03: change requests from portal signers on this version, open ones first, then newest first. */
  changeRequests: PlanChangeRequest[];
  /** PORTAL-03: the day the signers were asked to sign by, chosen when it was sent. */
  signBy: string | null;
}

/** POST /plans/:id/send. */
export interface PlanSendInput {
  /** Optional: the day to ask the signers to sign by, today or later. */
  signBy?: string | null;
}

/**
 * CLIENT-02: a draft's supervisor review. "waiting": the reviewer has it; "reviewed": they passed it,
 * and a change since asks them again; "returned": they sent it back with a note for the writer.
 */
export interface PlanReview {
  state: "waiting" | "reviewed" | "returned";
  reviewer: { id: string; name: string };
  askedBy: { id: string; name: string } | null;
  askedOn: string | null;
  reviewedOn: string | null;
  note: string | null;
}
/** GET /api/v1/plans/:id/reviewers (CLIENT-02): active co-workers who write plans and may see this client, not the reader. */
export interface PlanReviewers {
  items: Array<{ id: string; name: string; title: string; supervisor: boolean }>;
}
/** POST /api/v1/plans/:id/review: ask a co-worker who writes plans to review the draft. */
export interface PlanReviewAskInput {
  reviewerId: string;
}
/** POST /api/v1/plans/:id/review/answer: only the reviewer. Sending it back needs a note. */
export interface PlanReviewAnswerInput {
  reviewed: boolean;
  note?: string;
}
export const PLAN_REVIEW_NOTE_MAX = 1000;

/** POST /api/v1/plans. */
export interface PlanCreateInput {
  clientId: string;
  type: PlanType;
}
/** PATCH /api/v1/plans/:id: one section's new words. Drafts only. */
export interface PlanSectionInput {
  key: string;
  value: PlanSectionValue;
}
/** PUT /api/v1/plans/:id/signers. Drafts only. */
export interface PlanSignersInput {
  signers: Array<{ role: SignerRole; name: string; staffId?: string; contactId?: string }>;
}
/** POST /api/v1/plans/:id/signers/:signerId/sign. */
export interface PlanSignInput {
  method: SignMethod;
  signedOn: string;
}

// Crisis line (CRISIS-01 to CRISIS-04, docs/01-product/user-flows.md #6).

/** How a call ended. */
export const CRISIS_OUTCOMES = ["calmed", "coached", "returned", "emergency", "other"] as const;
export type CrisisOutcome = (typeof CRISIS_OUTCOMES)[number];
/** CRISIS-02: what is happening on a call, one or more, so reports can count calls by kind. The words live in i18n. */
export const CRISIS_CONCERNS = ["elopement", "harm_others", "self_harm", "property", "other"] as const;
export type CrisisConcern = (typeof CRISIS_CONCERNS)[number];
/** What happens after a call: nothing, a visit, or a task for someone. */
export const FOLLOW_UP_KINDS = ["none", "visit", "task"] as const;
export type FollowUpKind = (typeof FOLLOW_UP_KINDS)[number];
/** open: calls whose follow-up is not done. */
export const CRISIS_CALL_VIEWS = ["all", "open"] as const;
export type CrisisCallView = (typeof CRISIS_CALL_VIEWS)[number];
/** How many calls GET /crisis-calls gives at a time. */
export const CRISIS_CALLS_PAGE = 50;
/** The query keys GET /crisis-calls reads, also the calls page's URL. Never a client name. */
export const CRISIS_CALL_QUERY = ["view", "bcba", "sort", "size", "page"] as const;
/** D-159: ?sort= of the calls; `follow`: the open follow-ups first, then the done ones. */
export const CRISIS_CALL_SORTS = ["received", "client", "caller", "outcome", "taker", "follow"] as const;
export type CrisisCallSort = (typeof CRISIS_CALL_SORTS)[number];
export const CRISIS_CALL_SORT_START = "-received";
/** The crisis line page lists calls from this many days back. */
export const RECENT_CALL_DAYS = 7;

export interface OnCallShift {
  id: string;
  staff: { id: string; name: string };
  start: LocalTime;
  end: LocalTime;
  /** It has ended, so it stays as it was. */
  past: boolean;
  /** CRISIS-01: the person can take calls. A deactivated person's shift covers nobody: the line does not ring them. Nor does a shift that starts after their last day. */
  active: boolean;
  /** D-59: the person's last day, YYYY-MM-DD, while one is set. */
  leavesOn: string | null;
}

/** One week of the roster, Monday to Monday in the agency's time zone. */
export interface OnCallWeek {
  /** The Monday that starts the week. */
  week: string;
  shifts: OnCallShift[];
  /** Times in the week with nobody on call. */
  gaps: Array<{ start: LocalTime; end: LocalTime }>;
  /** The shift running now, or null. */
  now: OnCallShift | null;
  /** The agency's date and time now. */
  today: LocalTime;
}

export interface OnCallShiftInput {
  staffId: string;
  start: LocalTime;
  end: LocalTime;
}

/** Replaces the week's shifts that have not ended. */
export interface OnCallWeekInput {
  week: string;
  shifts: OnCallShiftInput[];
}

export interface CrisisCall {
  id: string;
  receivedAt: LocalTime;
  minutes: number | null;
  /** named: the reader may see the full name (CLIENT-01: Owner, Operations, or the client's own BCBA or team); else initials. */
  client: { id: string; firstName: string; lastName: string; uci: string | null; named: boolean };
  takenBy: { id: string; name: string };
  caller: string;
  /** The language the caller spoke; null on older calls and when nobody wrote it down. */
  callerLanguage: Language | null;
  /** What is happening, in CRISIS_CONCERNS order. Empty on calls logged before migration 0061. */
  concerns: CrisisConcern[];
  /** The plan steps tried on the call, by title, in the plan's order. Empty on older calls. */
  stepsUsed: string[];
  /** When 911 was called, as marked during the call; null when nobody marked it. */
  emergencyCalledAt: LocalTime | null;
  situation: string;
  actions: string;
  outcome: CrisisOutcome;
  /** CRISIS-04: a follow-up task is a task (TASK-03); taskId opens it. staff is who the task is with now. */
  followUp: { kind: FollowUpKind; staff: { id: string; name: string } | null; note: string; doneOn: string | null; taskId: string | null };
}

export interface CrisisCallList {
  items: CrisisCall[];
  counts: Record<CrisisCallView, number>;
  page: number;
  pages: number;
}

/** CRISIS-06 (phone add-on): a call to the crisis number, rung through to whoever was on call. */
export interface PhoneCall {
  id: string;
  receivedAt: LocalTime;
  /** The caller's number. Client data: never in a URL. */
  from: string;
  state: "ringing" | "answered" | "ended" | "missed";
  /** How long it lasted, once it ended. */
  seconds: number | null;
  /** Who it rang first; null when nobody was on call. */
  routedTo: { id: string; name: string } | null;
  /** A call log points to it. */
  logged: boolean;
}

/** GET /api/v1/phone-calls: the calls not logged yet, newest first. `on` is false without the phone add-on. */
export interface PhoneCallList {
  on: boolean;
  items: PhoneCall[];
}

export interface CrisisCallInput {
  /** CRISIS-06: the phone call this log is for. Each call is logged once. */
  phoneCallId?: string | null;
  clientId: string;
  takenBy: string;
  receivedAt: LocalTime;
  minutes: number | null;
  caller: string;
  /** Left out or null when nobody wrote it down. */
  callerLanguage?: Language | null;
  /** The titles of the plan steps tried. Left out when none were. */
  stepsUsed?: string[];
  /** When 911 was called, on the reader's clock. Left out or null when nobody marked it. Only with the outcome "emergency". */
  emergencyCalledAt?: LocalTime | null;
  /** At least one. */
  concerns: CrisisConcern[];
  situation: string;
  actions: string;
  outcome: CrisisOutcome;
  followUp: FollowUpKind;
  followUpStaffId: string | null;
  followUpNote: string;
}

/** GET /api/v1/crisis-clients: one individual the call may be about. */
export interface CrisisClientRow {
  id: string;
  firstName: string;
  lastName: string;
  uci: string | null;
  /** A final plan with crisis steps on the card. */
  plan: boolean;
  /** The reader is on their team now, or is their BCBA: these come first. */
  mine: boolean;
  /** The group home, day program or other partner they are at; null when at home. */
  facility: string | null;
  city: string | null;
}

/** An address to read out on a crisis call. No point and no link: it never goes to a map app. */
export interface CrisisAddress {
  addressLine: string | null;
  city: string | null;
  zip: string | null;
}

/** CRISIS-04: why a person is offered first when someone has to go: on the team, next on call, or the BCBA. */
export const CRISIS_GOER_REASONS = ["team", "next", "bcba"] as const;
export interface CrisisGoer {
  id: string;
  name: string;
  phone: string | null;
  why: (typeof CRISIS_GOER_REASONS)[number];
}

/** What the call screen shows beside the form (CRISIS-03): the client's final plan for a crisis, and their visit code. */
export interface CrisisClient {
  client: { id: string; firstName: string; lastName: string; uci: string | null; status: ClientStatus };
  /** A final plan with a section that prints on the card, or null. */
  plan: PlanDetail | null;
  card: { shortCode: string } | null;
  /** The last calls for this client, newest first. */
  calls: CrisisCall[];
  /**
   * CRISIS-02: the people the caller may be, as tap choices for "Who called", with
   * the phone to call back on. Only those the reader may see (shareableContacts).
   */
  contacts: Array<Pick<ClientContact, "id" | "name" | "relationship" | "detail" | "phone" | "language">>;
  /** D-97: where they live, to read to 911 or to the consultant who goes. */
  home: CrisisAddress;
  /** The partner they are at, with its desk phone; null when none. */
  facility: ({ name: string; type: FacilityType; phone: string | null } & CrisisAddress) | null;
  /** Their BCBA and their work phone; null when nobody is assigned. */
  bcba: { id: string; name: string; phone: string | null } | null;
  /** CRISIS-04: who to send first. The reader is never one of them. */
  goers: CrisisGoer[];
}

// Referral intake (REF-03 to REF-07, docs/01-product/user-flows.md #1).

/** How a referral arrived. The public form adds "form"; staff log the others. */
export const REFERRAL_SOURCES = ["form", "email", "phone"] as const;
export type ReferralSource = (typeof REFERRAL_SOURCES)[number];
/** The sources staff can log by hand (REF-03). */
export const STAFF_REFERRAL_SOURCES = ["email", "phone"] as const satisfies readonly ReferralSource[];
/** REF-05: new, then contacted, then accepted, declined or waitlisted. Accepted and declined are final. */
export const REFERRAL_STATUSES = ["new", "contacted", "accepted", "declined", "waitlisted"] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];
/** D-117: what comes next for an open or waitlisted referral. look_again is the waitlist's own. */
export const REFERRAL_NEXT_STEPS = ["call_back", "call_family", "wait_ipp", "wait_papers", "decide", "look_again"] as const;
export type ReferralNextStep = (typeof REFERRAL_NEXT_STEPS)[number];
/** The next steps a contact can end with. */
export const REFERRAL_CONTACT_STEPS = ["call_back", "call_family", "wait_ipp", "wait_papers", "decide"] as const satisfies readonly ReferralNextStep[];
/** D-117: how a contact went. Only a talk with the coordinator stops the 24-hour clock. */
export const REFERRAL_CONTACT_HOWS = ["phone", "email", "video", "in_person"] as const;
export type ReferralContactHow = (typeof REFERRAL_CONTACT_HOWS)[number];
export const REFERRAL_CONTACT_WHO = ["coordinator", "guardian"] as const;
export type ReferralContactWho = (typeof REFERRAL_CONTACT_WHO)[number];
/** REF-05, D-117: why a referral waits, or why the agency says no. Reports count them. "other" needs a note. */
export const WAITLIST_REASONS = ["no_hours", "no_staff_near", "no_language", "wait_papers", "wait_family", "other"] as const;
export const DECLINE_REASONS = ["no_staff_near", "no_hours", "outside_area", "age", "not_our_service", "chose_other", "other"] as const;
export type ReferralReason = (typeof WAITLIST_REASONS)[number] | (typeof DECLINE_REASONS)[number];
/** What a line in a referral's history is about. */
export const REFERRAL_EVENT_KINDS = ["status", "contact", "email", "details", "file"] as const;
export type ReferralEventKind = (typeof REFERRAL_EVENT_KINDS)[number];
/** open: new and contacted. */
export const REFERRAL_VIEWS = ["all", "open", "waitlisted", "accepted", "declined"] as const;
export type ReferralView = (typeof REFERRAL_VIEWS)[number];
/** The query keys GET /referrals reads, also the page's URL. Never a person's name. */
export const REFERRAL_LIST_QUERY = ["view", "due", "sort", "size", "page"] as const;
/** D-159: what the list can be sorted by. `due` is the day of the next step, or when the first answer is due. */
export const REFERRAL_SORTS = ["person", "step", "due", "came", "coordinator"] as const;
export type ReferralSort = (typeof REFERRAL_SORTS)[number];
export const REFERRAL_SORT_START = "due";
/** D-131: the staff Referrals page's address. status is the API's view; due=late lists the late next steps, a first answer too (DASH-02); view=cards shows cards. */
export const REFERRAL_PAGE_QUERY = ["status", "due", "view", "sort", "size", "page"] as const;
export type ReferralPageQuery = Partial<Record<(typeof REFERRAL_PAGE_QUERY)[number], string>>;
/** REF-04: hours to respond, not counting weekends and holidays. */
export const REFERRAL_CLOCK_HOURS = 24;
/** A referral in one of these statuses does not change again. */
export const REFERRAL_FINAL: readonly ReferralStatus[] = ["accepted", "declined"];

/** REF-01: how soon the public form says help is needed. */
export const REFERRAL_URGENCIES = ["week", "month", "planning"] as const;
export type ReferralUrgency = (typeof REFERRAL_URGENCIES)[number];
/** REF-02 (D-48): what happened lately. The words live in i18n. */
export const REFERRAL_RISKS = ["self_harm", "harm_others", "property", "elopement", "police", "hospital"] as const;
export type ReferralRisk = (typeof REFERRAL_RISKS)[number];
/** Where the person lives now. */
export const LIVING_SITUATIONS = ["family_home", "group_home", "supported_living", "foster_care", "own_home", "other"] as const;
export type LivingSituation = (typeof LIVING_SITUATIONS)[number];
/** Who makes decisions with or for the person. */
export const GUARDIAN_ROLES = ["parent", "conservator", "legal_guardian", "other"] as const;
export type GuardianRole = (typeof GUARDIAN_ROLES)[number];

/**
 * REF-02 (D-48): the rest of a crisis referral form, all optional. A working
 * list until T&K's own form is compared in discovery.
 */
export interface ReferralFacts {
  /** As the coordinator wrote it: "Autism, ADHD". */
  diagnosis: string | null;
  /** The behaviors of concern, how often, and where. */
  behaviors: string | null;
  /** What happened in the last 90 days. */
  risks: ReferralRisk[];
  living: LivingSituation | null;
  /** School or day program. */
  school: string | null;
  guardianName: string | null;
  guardianRole: GuardianRole | null;
  guardianPhone: string | null;
  /** The family needs an interpreter. */
  interpreter: boolean;
}

/** Referrals on one page of the list. */

/** REF-04: under this many hours left, the clock turns amber. */
export const REFERRAL_WARN_HOURS = 4;

/** D-117: what comes next, on which day, and who does it (null: anyone in the office). */
export interface ReferralNext {
  step: ReferralNextStep;
  on: string;
  staff: { id: string; name: string } | null;
}

export interface ReferralSummary {
  id: string;
  receivedAt: LocalTime;
  source: ReferralSource;
  regionalCenter: { id: string; name: string; shortName: string | null };
  firstName: string;
  lastName: string;
  dob: string;
  service: ClientService;
  coordinator: { name: string; email: string | null; phone: string | null };
  status: ReferralStatus;
  respondBy: LocalTime;
  respondedAt: LocalTime | null;
  /** Minutes until the clock runs out, below zero when overdue. Null once answered. */
  minutesLeft: number | null;
  /** Once answered: minutes from received to the answer, and past the due time (0 when on time). From the stored moments, so a clock change counts right. */
  answeredInMinutes: number | null;
  answeredLateMinutes: number | null;
  /** REF-07: the service's youngest age when this person is younger, so the referral needs a case-by-case review. */
  reviewAge: number | null;
  /** The latest note, such as what the coordinator said. */
  lastNote: string | null;
  /** Age today. */
  age: number;
  /** REF-02: what happened in the last 90 days. */
  risks: ReferralRisk[];
  /** D-117: null once accepted or declined, and on a referral nobody planned a step for. */
  next: ReferralNext | null;
  /** The day of the latest contact with the coordinator or the family. */
  lastContactOn: string | null;
  /** Why it waits, or why it was declined. Null on an older referral: lastNote says it. */
  why: ReferralReason | null;
  /** When it was accepted, declined or waitlisted. */
  decidedOn: string | null;
  /** Accepted, and the individual has no authorization yet, so no visit can start (AUTH-01). */
  noAuthorization: boolean;
}

/** One line of a referral's history (REF-05). */
export interface ReferralEvent {
  kind: ReferralEventKind;
  status: ReferralStatus;
  note: string;
  at: LocalTime;
  /** Who did it; null for the website form, or before names were kept. */
  by: string | null;
  how: ReferralContactHow | null;
  who: ReferralContactWho | null;
  /** contact: they talked. email: it went out. */
  reached: boolean | null;
  reason: ReferralReason | null;
}

/** REF-06: someone already on file who is, or may be, the referred person. */
export interface ReferralMatch {
  id: string;
  firstName: string;
  lastName: string;
  dob: string;
  services: ClientService[];
  /** uci: the same UCI, so the same person. name: the same name and birth date, so the office decides. */
  by: "uci" | "name";
}

/** A BCBA to accept a referral with. */
export interface ReferralBcba {
  id: string;
  name: string;
  languages: Language[];
  region: string | null;
  /** Active individuals they supervise now. */
  clients: number;
}

/** A file sent with a referral, such as the authorization (REF-01). */
export interface ReferralFile {
  id: string;
  fileName: string;
  contentType: DocumentType;
  sizeBytes: number;
  uploadedAt: LocalTime;
}

export interface ReferralDetail extends ReferralSummary, ReferralFacts {
  /** REF-06: accepting makes the parent or guardian the first contact. False without a number that works. */
  guardianToContact: boolean;
  /** What the coordinator quotes: "R-4F7Q-2A1B". From the ID; never a name. */
  reference: string;
  uci: string | null;
  language: Language;
  /** From the public form (REF-01); null when staff logged it. */
  city: string | null;
  urgency: ReferralUrgency | null;
  reason: string;
  files: ReferralFile[];
  /** The whole history, oldest first (REF-05). */
  events: ReferralEvent[];
  /** The client the referral became, once accepted. */
  clientId: string | null;
  /** REF-06: someone already on file. With the same UCI, accepting adds to their record. */
  existingClient: ReferralMatch | null;
  /** REF-07: the youngest age this service takes without a review; null when it has no rule. */
  minAge: number | null;
  /** The Regional Center's active services of this kind, with today's rate (null: none yet). Null for a reader who does not read rates. */
  centerServices: { name: string; unit: ServiceUnit; rateCents: number | null }[] | null;
  /** Who the office can accept it with, and who can do the next step. Empty once it is final. */
  bcbas: ReferralBcba[];
  people: { id: string; name: string }[];
  today: string;
  /** The next day the agency works, for the task to get the authorization. */
  nextWorkday: string;
}

/** D-117: what the Referrals page says to do first. */
export interface ReferralTodo {
  /** New referrals past their answer time, the longest wait first. */
  late: { id: string; firstName: string; lastName: string; coordinator: string; receivedAt: LocalTime }[];
  /** Next steps whose day has come. */
  due: { id: string; firstName: string; lastName: string; coordinator: string; next: ReferralNext }[];
  /** Referrals the office talks about with no next step. */
  unplanned: { id: string; firstName: string; lastName: string; lastContactOn: string | null }[];
  /** Accepted referrals whose person has no authorization. */
  noAuthorization: number;
}

/** GET /api/v1/referrals/coordinators: Service Coordinators the agency has worked with, for Add referral. */
export interface KnownCoordinator {
  regionalCenterId: string;
  name: string;
  email: string | null;
  phone: string | null;
}

/** POST /api/v1/referrals/same-person: is this person here already? In the body, so no name goes in an address. */
export interface SamePersonInput {
  firstName: string;
  lastName: string;
  dob: string;
  uci: string | null;
}
export interface SamePerson {
  client: ReferralMatch | null;
  /** An open or waitlisted referral for the same person. */
  referral: { id: string; firstName: string; lastName: string; receivedAt: LocalTime } | null;
}

export interface ReferralList {
  items: ReferralSummary[];
  counts: Record<ReferralView, number>;
  page: number;
  pages: number;
  /** This calendar month's response times. */
  month: { answered: number; averageMinutes: number | null; late: number };
  /** The agency's local time now, for "Today" and the time to prefill. */
  now: LocalTime;
  /** WEB-03: the agency's public referral form, to send to coordinators. Null while the agency has no website address. */
  formUrl: string | null;
  /** DASH-02 ?due=late: only open referrals whose next step is late are listed, and this is how many. Null when the list is not filtered. */
  late: number | null;
  /** How many the filters and the words match, on every page. */
  total: number;
  /** REF-04: how many open referrals are late now, whatever the list shows: past the first answer's time, or past the day of the next step. */
  overdue: number;
  todo: ReferralTodo;
}

/** POST /api/v1/referrals: a referral that came by email or phone (REF-03). As JSON, or as a form with its "file". */
export interface ReferralInput extends ReferralFacts {
  source: ReferralSource;
  receivedAt: LocalTime;
  regionalCenterId: string;
  coordinatorName: string;
  coordinatorEmail: string | null;
  coordinatorPhone: string | null;
  firstName: string;
  lastName: string;
  dob: string;
  uci: string | null;
  language: Language;
  service: ClientService;
  reason: string;
}

/**
 * GET /api/v1/public/site: what the agency's website shows, all from its own
 * settings (WEB-01). No client data. Null where the agency has not said yet:
 * the site leaves that part out rather than show a placeholder (WEB-02).
 */
export interface PublicSite {
  legalName: string | null;
  mainPhone: string | null;
  /** The Regional Centers the agency is vendored with, and the counties each one serves. */
  regionalCenters: { id: string; name: string; counties: string[] }[];
  /**
   * The services the website shows, in the shared order: each one the agency is
   * vendored for, with its Regional Center service codes, and each one it offers
   * privately (WEB-13). A service can be both.
   */
  services: { kind: ClientService; codes: string[]; privatePay: boolean }[];
  /** The staff app's primary address, for "Staff sign in" (WEB-04). */
  staffHost: string | null;
  /** The family portal's primary address, for "Family sign in" (WEB-04). */
  portalHost: string | null;
  /** CONTENT-08: the agency has live items for the public, so the site shows Resources. */
  hasResources: boolean;
  /** WEB-07: the footer's contact and trust details. */
  mailingAddress: string | null;
  /** The active vendor numbers, one per Regional Center and service, without repeats. */
  vendorNumbers: string[];
  website: WebsiteSettings;
}

/**
 * POST /api/v1/public/referrals (multipart): the public form, with an
 * optional file. "website" is a field people never see: a form that fills it
 * is a robot, and is answered as if it worked.
 */
export interface PublicReferralInput extends ReferralFacts {
  coordinatorName: string;
  coordinatorEmail: string;
  coordinatorPhone: string | null;
  regionalCenterId: string;
  firstName: string;
  lastName: string;
  dob: string;
  uci: string | null;
  language: Language;
  city: string | null;
  service: ClientService;
  urgency: ReferralUrgency;
  reason: string;
}

/** What the confirmation shows and emails: a reference and a date, never the person's name. */
export interface PublicReferralSent {
  reference: string;
  respondBy: LocalTime;
}

/** GET /api/v1/public/cards/:token: only what a stranger who scans a visit code may see (WEB-06). */
export interface PublicCard {
  /** Null when the code is no longer in use: the page still shows the crisis line. */
  shortCode: string | null;
}

/** The next step a form sends. staffId null: anyone in the office. */
export interface ReferralNextInput {
  step: ReferralNextStep;
  on: string;
  staffId: string | null;
}

/** POST /api/v1/referrals/:id/contact (REF-05, D-117). */
export interface ReferralContactInput {
  who: ReferralContactWho;
  how: ReferralContactHow;
  reached: boolean;
  note: string;
  next: ReferralNextInput;
}

/** POST /api/v1/referrals/:id/waitlist (REF-05, D-117). A referral on the waitlist can get a new day the same way. */
export interface ReferralWaitlistInput {
  reason: (typeof WAITLIST_REASONS)[number];
  note: string;
  lookAgainOn: string;
  staffId: string | null;
  /** Tell the coordinator by email. The email has the reference and never a name or the note. */
  email: boolean;
}

/** POST /api/v1/referrals/:id/decline (REF-05, D-117). */
export interface ReferralDeclineInput {
  reason: (typeof DECLINE_REASONS)[number];
  note: string;
  email: boolean;
}

/** PATCH /api/v1/referrals/:id: a detail fixed while the referral is open. How, when and why it came stay as they arrived. */
export type ReferralDetailsInput = Partial<Omit<ReferralInput, "source" | "receivedAt" | "reason"> & { city: string | null }>;

/** POST /api/v1/referrals/:id/accept (REF-06). The person's details come from the referral. */
export interface ReferralAcceptInput {
  bcbaId: string | null;
  services: ClientService[];
  note: string;
  /** The person with the same name and birth date is this person: add to their record. Null: make a new record. */
  sameAs?: string | null;
  /** AUTH-01: a task for the person who accepts, due the next working day, to get the authorization. In their own words. */
  task?: string | null;
  /** Tell the coordinator by email. */
  email?: boolean;
  /** STAFF-04: go ahead though the BCBA is missing a required credential. */
  acknowledge?: boolean;
}

// ---------------------------------------------------------------------------
// Billing (BILL-01 to BILL-06). A worksheet is built from the month's visits
// every time it is read; it is stored only once it is entered in eBilling.

/** Why a visit is not on the worksheet (BILL-03). */
export const BILLING_HOLD_REASONS = ["not_approved", "outside_dates", "over_units", "no_rate", "after_entry"] as const;
export type BillingHoldReason = (typeof BILLING_HOLD_REASONS)[number];

/** Where one center's month stands. */
export const BILLING_STATES = ["draft", "ready", "entered", "paid"] as const;
export type BillingState = (typeof BILLING_STATES)[number];

/** BILL-06 (D-107): months across the Billing home grid, newest first. */
export const BILLING_GRID_MONTHS = 4;
/** BILL-05: ended months the Billing home checks for a worksheet still to enter. */
export const BILLING_ENTER_MONTHS = 6;

/** An invoice as entered in eBilling (BILL-05), with its payment (BILL-06). */
export interface InvoiceSummary {
  id: string;
  /** The day it was entered in eBilling. */
  enteredOn: string;
  enteredBy: string | null;
  lines: number;
  units: number;
  amountCents: number;
  paidCents: number | null;
  paidOn: string | null;
  paymentNote: string | null;
}

/** One Regional Center's month. */
export interface BillingCenterMonth {
  center: { id: string; name: string; shortName: string | null; layoutChecked: boolean };
  state: BillingState;
  lines: number;
  /** Visits held back, with units, across the month. */
  held: number;
  units: number;
  amountCents: number;
  invoice: InvoiceSummary | null;
}

/** A visit that is not billed, and why (BILL-03). */
export interface HeldLine {
  visitId: string;
  client: { id: string; firstName: string; lastName: string };
  center: { id: string; shortName: string | null; name: string };
  authorization: { id: string; number: string; startDate: string; endDate: string };
  day: string;
  units: number;
  reason: BillingHoldReason;
  /** The visit's status, so the fix opens in the right place. */
  visitStatus: VisitStatus;
}

/** GET /api/v1/billing?month=YYYY-MM */
export interface BillingOverview {
  month: string;
  /** The agency's local day today. */
  today: string;
  /** True once the month has ended and its worksheets can be entered. */
  monthOver: boolean;
  centers: BillingCenterMonth[];
  held: HeldLine[];
  /** The month before, for its entry and payment status. */
  previous: { month: string; centers: BillingCenterMonth[] };
}

/** GET /api/v1/billing/home?to=YYYY-MM (BILL-06, D-107): every center by month, what is held, and what is owed. */
export interface BillingHome {
  /** The agency's local day today. */
  today: string;
  /** The newest month in the grid. */
  to: string;
  /** BILLING_GRID_MONTHS months, newest first, each with every active center. */
  months: { month: string; monthOver: boolean; centers: BillingCenterMonth[] }[];
  /** Ended months not entered yet, with lines on them, oldest first: the To do. */
  toEnter: (BillingCenterMonth & { month: string })[];
  /** The held visits, as on GET /billing for this month. */
  held: HeldLine[];
  /** Entered in eBilling and not paid yet, every month, oldest first. */
  waiting: { center: { id: string; name: string; shortName: string | null }; month: string; enteredOn: string; amountCents: number }[];
}

export interface WorksheetLineOut {
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  authorization: { id: string; number: string; startDate: string; endDate: string; unitsAuthorized: number };
  service: { name: string; vendorNumber: string; serviceCode: string; subCode: string | null; unit: ServiceUnit };
  days: { day: string; units: number }[];
  units: number;
  rateCents: number | null;
  amountCents: number;
  /** BILL-02: the visits behind the line. */
  visits: { id: string; day: string; units: number }[];
  duplicateDays: string[];
}

/** BILL-01: the views of a worksheet: every line, the held visits, or the lines added up by service code. */
export const WORKSHEET_VIEWS = ["lines", "held", "codes"] as const;
export type WorksheetView = (typeof WORKSHEET_VIEWS)[number];

/** GET /api/v1/billing/:centerId?month=YYYY-MM (BILL-01, BILL-02). */
export interface Worksheet {
  month: string;
  today: string;
  monthOver: boolean;
  center: { id: string; name: string; shortName: string | null; layoutChecked: boolean; ebillingNotes: string | null };
  state: BillingState;
  lines: WorksheetLineOut[];
  held: HeldLine[];
  totals: { lines: number; units: number; amountCents: number };
  invoice: InvoiceSummary | null;
}

/** POST /api/v1/billing/:centerId/:month/enter (BILL-05). */
export interface InvoiceEnterInput {
  enteredOn: string;
}

/** POST /api/v1/billing/:centerId/:month/payment (BILL-06). */
export interface PaymentInput {
  paidCents: number;
  paidOn: string;
  note: string | null;
}

// ---------------------------------------------------------------------------
// Reports (DASH-01 to DASH-04). Every number links to the records behind it.
// ---------------------------------------------------------------------------

/** The reports, in the order the Reports menu lists them. */
export const REPORTS = ["hours", "verification", "referrals", "authorizations", "billing", "crisis", "credentials", "training", "deadlines", "incidents", "supervision"] as const;
export type ReportName = (typeof REPORTS)[number];
/** A report that needs more than reading dashboards; its tab shows only to roles that have this. QA-04: incidents, to those who review them. */
export const REPORT_NEEDS: Partial<Record<ReportName, { cap: RoleCapability; level: AccessLevel }>> = {
  deadlines: { cap: "report_deadlines", level: "read" },
  incidents: { cap: "incidents", level: "approve" },
  supervision: { cap: "supervision", level: "read" },
};
/** The reports these roles may open, in tab order. */
export const reportsFor = (roles: readonly StaffRole[]): ReportName[] =>
  REPORTS.filter((r) => roleCan(roles, "dashboards", "read") && (!REPORT_NEEDS[r] || roleCan(roles, REPORT_NEEDS[r].cap, REPORT_NEEDS[r].level)));

/** DASH-05: how often a person gets an email that a report is ready: each Monday, or on the 1st. */
export const REPORT_EMAIL_EVERY = ["week", "month"] as const;
export type ReportEmailEvery = (typeof REPORT_EMAIL_EVERY)[number];
/** GET /api/v1/me/report-schedules: the reports this person gets an email about. */
export interface ReportSchedules {
  items: Array<{ report: ReportName; every: ReportEmailEvery }>;
}
/** PUT /api/v1/me/report-schedules/:report. Null stops the email. */
export interface ReportScheduleInput {
  every: ReportEmailEvery | null;
}

/** How many months back a monthly report's month picker reaches, this month included. */
export const REPORT_MONTHS = 6;

/** How far ahead "Authorizations ending" can look, in days. The first is the default. */
export const REPORT_ENDING_DAYS = [60, 30, 90] as const;
export type ReportEndingDays = (typeof REPORT_ENDING_DAYS)[number];

/** How many months "Billing by Regional Center" covers. The first is the default. */
export const REPORT_BILLING_MONTHS = [6, 12] as const;
export type ReportBillingMonths = (typeof REPORT_BILLING_MONTHS)[number];

/**
 * DASH-03: until the agency sets its own, a visit not submitted this many
 * hours after check-out is late (AgencyRules.submitOverdueHours, D-42, D-128).
 */
export const SUBMIT_OVERDUE_HOURS = 24;

/** One overdue note: the visit, who owes it, the client as initials. */
export interface OverdueNote {
  visitId: string;
  staff: { id: string; name: string };
  /** CLIENT-01: "Sánchez, Ana" for an Owner, Operations or someone on the client's team; "A.S." for anyone else. */
  client: { id: string; name: string };
  checkedOut: LocalTime;
  /** Sent back notes wait on their consultant too. */
  sentBack: boolean;
}

/** GET /api/v1/reports/notes-overdue?team=me (DASH-03): oldest first. */
export interface NotesOverdueReport {
  /** The agency's rule: hours after check-out. */
  hours: number;
  items: OverdueNote[];
}

/** In a region filter, the value that means "staff with no region". */
export const NO_REGION = "none";

/** A month in a report: which month, and how much of it has passed. */
export interface ReportMonth {
  /** YYYY-MM */
  month: string;
  today: string;
  monthOver: boolean;
  /**
   * Working days (Monday to Friday, not an agency holiday) passed so far, today included, and in the whole month,
   * and the agency's holidays that fall on a weekday: in the month, and passed so far.
   */
  workingDays: { passed: number; total: number; holidays: number; holidaysPassed: number };
}

/** One row of "Hours against target": a region or one person. */
export interface HoursRow {
  /** The region (NO_REGION for none) or the staff ID. */
  key: string;
  label: string;
  /** Hours from check-in to check-out on delivered visits and done facility sessions (VISIT-10). */
  hours: number;
  /** The target for the month so far: the monthly target times the share of working days passed. Null when no target is set. */
  targetToDate: number | null;
  /** The whole month's target. Null when no target is set. */
  monthTarget: number | null;
  /** Consultants and BCBAs counted. 1 on a person's row. */
  people: number;
  visits: number;
  /** Done facility sessions: no client, no note, no review. */
  sessions: number;
  /** Delivered visits that passed every check without a manual review. */
  verified: number;
}

/** A done facility session, for the list behind a person's hours (VISIT-10). */
export interface ReportSession {
  id: string;
  day: string;
  start: string;
  end: string;
  hours: number;
  facility: { id: string; name: string };
  service: PrivatePayService;
  topic: string | null;
  verification: VisitVerification | null;
  flags: VisitFlagCode[];
}

/** A delivered visit, for the list behind a person's hours. */
export interface ReportVisit {
  id: string;
  day: string;
  start: string;
  end: string;
  hours: number;
  client: { id: string; firstName: string; lastName: string };
  service: string;
  status: VisitStatus;
  verification: VisitVerification | null;
  flags: VisitFlagCode[];
}

/** GET /api/v1/reports/hours?month=&region=&staff= (DASH-01, DASH-04). */
export interface HoursReport extends ReportMonth {
  /** PLAT-07: holidays lower the month's targets. Off, they count as working days. */
  holidaysLowerTargets: boolean;
  /** DASH-03: with ?team=me, the rows are the people the reader supervises. */
  team: boolean;
  /** The region shown, when the rows are its people. */
  region: string | null;
  /** The person shown, when the page lists their visits. */
  person: { id: string; name: string; region: string | null; monthTarget: number | null; targetToDate: number | null } | null;
  rows: HoursRow[];
  totals: HoursRow;
  visits: ReportVisit[];
  /** The person's done facility sessions, when the page shows a person. */
  sessions: ReportSession[];
}

/** One person's verification in a month (VISIT-03). */
export interface VerificationRow {
  staff: { id: string; name: string; region: string | null };
  visits: number;
  verified: number;
  flagged: number;
  /** Visits checked in by hand, not by scanning the visit code. */
  manual: number;
}

/** GET /api/v1/reports/verification?month= */
export interface VerificationReport extends ReportMonth {
  rows: VerificationRow[];
  totals: Omit<VerificationRow, "staff">;
  /** How often each check failed, most first. */
  flags: { code: VisitFlagCode; count: number }[];
}

/** One month of referrals (REF-05). */
export interface ReferralMonthRow {
  month: string;
  received: number;
  /** Answered by the respond-by time. */
  onTime: number;
  /** Answered after it, or not answered and past it. */
  late: number;
  /** Not answered yet, and not due yet. */
  waiting: number;
  /** Average minutes from received to first answer. Null when none were answered. */
  averageMinutes: number | null;
  accepted: number;
  declined: number;
  waitlisted: number;
}

/** A referral in the list behind a month. The export takes the initials only. */
export interface ReportReferral {
  id: string;
  initials: string;
  /** CLIENT-01: "Vang, Itzel" for an Owner or Operations; the initials for anyone else. On screen only. */
  name: string;
  center: string;
  receivedAt: LocalTime;
  respondedAt: LocalTime | null;
  minutes: number | null;
  onTime: boolean | null;
  status: ReferralStatus;
}

/** GET /api/v1/reports/referrals?month= */
export interface ReferralsReport {
  today: string;
  months: ReferralMonthRow[];
  /** The month whose referrals are listed. */
  month: string | null;
  referrals: ReportReferral[];
  /** D-117: why referrals wait or were declined, in the month listed or over all these months, the most common first. */
  reasons: { status: "waitlisted" | "declined"; reason: ReferralReason; count: number }[];
}

/** An authorization ending soon (AUTH-04). */
export interface EndingAuthorization {
  id: string;
  number: string;
  endDate: string;
  daysLeft: number;
  unitsAuthorized: number;
  unitsApproved: number;
  /** This month's when they are for each month (D-177). */
  unitsUsed: number;
  unitsPeriod: UnitsPeriod;
  unit: ServiceUnit;
  service: string;
  client: { id: string; firstName: string; lastName: string };
  center: { id: string; name: string; shortName: string | null };
  bcba: { id: string; name: string } | null;
  /** A later authorization for the same client and service is already on file. */
  renewed: boolean;
  /** The day someone asked the Regional Center for a renewal. */
  renewalRequestedOn: string | null;
}

/** GET /api/v1/reports/authorizations?days= */
export interface AuthorizationsReport {
  today: string;
  days: ReportEndingDays;
  items: EndingAuthorization[];
}

/** One Regional Center over the months covered (BILL-05, BILL-06). */
export interface BillingCenterRow {
  center: { id: string; name: string; shortName: string | null };
  /** Months entered in eBilling. */
  entered: number;
  /** Ended months (YYYY-MM, oldest first) with approved visits not entered yet. */
  notEntered: string[];
  billedCents: number;
  paidCents: number;
  /** Entered and not paid yet. */
  awaitingCents: number;
  /** Paid less than billed. */
  shortCents: number;
  /** Average days from the day entered to the day paid. Null when nothing is paid. */
  averageDaysToPay: number | null;
}

/** One entered month of a center, for the list behind its row. */
export interface ReportInvoice {
  month: string;
  amountCents: number;
  enteredOn: string;
  paidCents: number | null;
  paidOn: string | null;
  note: string | null;
}

/** GET /api/v1/reports/billing?months=&center= */
export interface BillingReport {
  today: string;
  months: ReportBillingMonths;
  /** The first month covered, YYYY-MM. */
  from: string;
  rows: BillingCenterRow[];
  totals: Omit<BillingCenterRow, "center">;
  /** The center whose months are listed. */
  center: { id: string; name: string } | null;
  invoices: ReportInvoice[];
}

/** A crisis call, for the list behind a number (CRISIS-04). The export takes the initials only. */
export interface ReportCrisisCall {
  id: string;
  receivedAt: LocalTime;
  initials: string;
  /** CLIENT-01: in full for an Owner, Operations or the client's own BCBA or team; the initials otherwise. On screen only. */
  name: string;
  clientId: string;
  takenBy: string;
  minutes: number | null;
  outcome: CrisisOutcome;
  followUp: FollowUpKind;
  followUpDone: boolean;
}

/** GET /api/v1/reports/crisis?month=&outcome= */
export interface CrisisReport extends ReportMonth {
  calls: number;
  averageMinutes: number | null;
  outcomes: { outcome: CrisisOutcome; count: number }[];
  followUps: { open: number; done: number };
  /** The outcome whose calls are listed, or "all". */
  outcome: CrisisOutcome | "all" | null;
  list: ReportCrisisCall[];
}

/** One credential type across active staff (STAFF-02). */
export interface CredentialTypeRow {
  type: { id: string; name: string; expires: boolean };
  /** Active staff whose roles require it. */
  required: number;
  current: number;
  expiring: number;
  expired: number;
  missing: number;
}

/** GET /api/v1/reports/credentials?type= */
export interface CredentialsReport {
  today: string;
  rows: CredentialTypeRow[];
  /** The type whose people are listed. */
  type: { id: string; name: string } | null;
  people: { id: string; name: string; title: string; state: CredentialState; expiresOn: string | null }[];
}

/** One course on the training report: its open assignments, by how far people are. */
export interface TrainingCourseRow {
  course: { id: string; title: string };
  lessons: number;
  /** Open assignments. */
  assigned: number;
  /** Of those, the ones given to staff. */
  staff: number;
  finished: number;
  /** At least one lesson done, not finished. */
  started: number;
  notStarted: number;
}

/** One person who has the course. A contact's client shows as initials. */
export interface TrainingPersonRow {
  enrollmentId: string;
  person: { kind: "staff"; id: string; name: string; title: string | null } | { kind: "contact"; name: string; relationship: ContactRelationship; clientId: string; client: string };
  done: number;
  assignedOn: string;
  /** The day of the latest lesson done. */
  lastDoneOn: string | null;
  completedOn: string | null;
}

/** GET /api/v1/reports/training?course= (LMS-02: track completion). */
export interface TrainingReport {
  today: string;
  rows: TrainingCourseRow[];
  /** The course whose people are listed. */
  course: { id: string; title: string; lessons: number } | null;
  people: TrainingPersonRow[];
}

/** POST /api/v1/staff/:id/hour-target (DASH-04). */
export interface HourTargetInput {
  /** YYYY-MM: the first month it holds. */
  startsOn: string;
  hours: number;
}

/** A person's hour targets, newest first. */
export interface HourTarget {
  startsOn: string;
  hours: number;
}

// ---------------------------------------------------------------------------
// Settings: holidays (PLAT-07)
// ---------------------------------------------------------------------------

/**
 * PLAT-07: what may be booked on a holiday. crisis_only: crisis visits only;
 * closed: nothing. With the agency's "Allow crisis visits on holidays" off,
 * every holiday is closed whatever its own policy says.
 */
export const HOLIDAY_POLICIES = ["crisis_only", "closed"] as const;
export type HolidayPolicy = (typeof HOLIDAY_POLICIES)[number];

/** A day the agency is closed. */
export interface Holiday {
  id: string;
  /** YYYY-MM-DD */
  day: string;
  name: string;
  /** The holiday's own policy, as saved. */
  policy: HolidayPolicy;
  /** Visits booked or done that day, cancelled ones left out. */
  visits: number;
  /** Of those, the visits its rule does not allow: every visit on a closed day, or one that is not a crisis visit. */
  notAllowed: number;
}

/** GET /api/v1/settings/holidays?year= */
export interface HolidaysPage {
  year: number;
  /** Years with holidays, with this year and next year always there, oldest first. */
  years: number[];
  /** The agency's today, YYYY-MM-DD. Only later holidays can change. */
  today: string;
  holidays: Holiday[];
  /** "Copy last year": the year before's holidays on their dates in this year. */
  copy: HolidayCopy[];
  rules: AgencyRules;
}

/** Why a copied holiday is not added: its date already has one, or it is today or earlier. */
export const HOLIDAY_COPY_SKIPS = ["taken", "past"] as const;
export type HolidayCopySkip = (typeof HOLIDAY_COPY_SKIPS)[number];

/** One of last year's holidays, moved to this year. */
export interface HolidayCopy {
  day: string;
  name: string;
  /** Its date last year. */
  from: string;
  /** No rule is known for the name, so the month and day were kept. Worth a check. */
  kept: boolean;
  /** Why it is not added, or null when it is. */
  skip: HolidayCopySkip | null;
}

/** POST /api/v1/settings/holidays and PATCH /api/v1/settings/holidays/:id. */
export interface HolidayInput {
  day: string;
  name: string;
  /** Crisis only when left out. */
  policy?: HolidayPolicy;
}

/** D-175: the rules on Settings: Consultant app, each on or off. */
export const CONSULTANT_APP_RULES = ["driveTimes", "payMiles"] as const;
export type ConsultantAppRule = (typeof CONSULTANT_APP_RULES)[number];

/** The rules the settings pages switch (PATCH /api/v1/settings/rules, only the fields sent change). */
export interface AgencyRules {
  /** DASH-04: a holiday lowers a month's hour target by its share of the working days. */
  holidaysLowerTargets: boolean;
  /** PLAT-07: crisis visits may be booked on a holiday whose policy is crisis only. Off: every holiday is closed. */
  holidayCrisisVisits: boolean;
  /** EXP-01: where the day's first trip starts. */
  mileageStart: MileageStart;
  /** EXP-01: the day's first trip from the person's start point takes off their usual commute. */
  mileageDeductCommute: boolean;
  /** EXP-02: an edit that changes the worked-out miles by more than this percent flags the visit. */
  mileageFlagPercent: number;
  /** A check-in this far from the client's address flags OUTSIDE_RADIUS. */
  checkInRadiusMeters: number;
  /** A reported GPS accuracy worse than this flags LOW_GPS_ACCURACY. */
  gpsAccuracyMeters: number;
  /** A check-in this far before or after the scheduled time flags OFF_SCHEDULE. */
  scheduleWindowMinutes: number;
  /** A phone clock this far from the server's flags CLOCK_SKEW. */
  clockSkewMinutes: number;
  /** APPR-01: a visit that passes every check is approved without a supervisor. */
  autoApprove: boolean;
  /** A client's first this-many visits go to a supervisor even when they pass. 0 is off. */
  reviewFirstVisits: number;
  /** DASH-03: a note not signed this many hours after check-out is overdue (D-42). */
  submitOverdueHours: number;
  /** Q-29: the drive to a facility session is paid as mileage, and the next trip starts at the facility. */
  mileageFacilitySessions: boolean;
  /** D-175: the consultant app shows how long the drive to the next stop takes, and when to leave. */
  driveTimes: boolean;
  /** D-175: the agency pays for miles. Off: none are worked out or added; ones recorded before stay and are paid. */
  payMiles: boolean;
  /** PAY-01 (Q-09): how the payroll file is laid out. */
  payrollLayout: PayrollLayout;
  /** PAY-01: the earning codes the payroll system uses for mileage and for expenses. */
  payrollMileageCode: string;
  payrollExpenseCode: string;
  /** CONTENT-08: BCBAs may write and publish news and library items. */
  contentBcbaPublish: boolean;
  /** LMS-05: BCBAs may build training courses. */
  trainingBcbaBuild: boolean;
}

/**
 * PAY-01 (Q-09): the payroll file's layouts. "detail" is one row a person, day
 * and pay code; "earnings" is one row a person and earning code for the period,
 * the shape most payroll systems import.
 */
export const PAYROLL_LAYOUTS = ["detail", "earnings"] as const;
export type PayrollLayout = (typeof PAYROLL_LAYOUTS)[number];
/** GET /api/v1/settings/payroll-file */
export interface PayrollFilePage {
  layout: PayrollLayout;
  mileageCode: string;
  expenseCode: string;
  /** Active people who deliver visits and have no payroll ID yet. */
  missing: { id: string; name: string }[];
}

/** An earning code: letters, digits, dashes and underscores, as payroll systems take them. */
export const EARNING_CODE = /^[A-Za-z0-9_-]{1,20}$/;

/** The whole-number rules and the range each may take; the database checks the same ranges. */
export const RULE_RANGES = {
  mileageFlagPercent: [1, 100],
  checkInRadiusMeters: [25, 1000],
  gpsAccuracyMeters: [10, 500],
  scheduleWindowMinutes: [5, 240],
  clockSkewMinutes: [1, 60],
  reviewFirstVisits: [0, 10],
  submitOverdueHours: [4, 168],
} as const satisfies Partial<Record<keyof AgencyRules, readonly [number, number]>>;
export type NumberRule = keyof typeof RULE_RANGES;

// ---------------------------------------------------------------------------
// Record retention (Q-14, CLIENT-06). The Owner sets how long a discharged
// client's records are kept. The worker tells the Owner when a record's date
// has passed; nothing is deleted on its own.

/** GET and PATCH /api/v1/settings/retention: the Owner's rules. */
export interface RetentionRules {
  /** Records are kept this many years after discharge. */
  years: number;
  /** A minor's records are kept at least until they reach this age. */
  minorAge: number;
}

/** The ranges each rule may take; the database checks the same ranges. Title 17 asks vendors to keep records 5 years. */
export const RETENTION_RANGES = { years: [5, 30], minorAge: [18, 28] } as const satisfies Record<keyof RetentionRules, readonly [number, number]>;
export const RETENTION_DEFAULTS: RetentionRules = { years: 7, minorAge: 19 };
/** The retention page lists records whose date comes within this many days. */
export const RETENTION_SOON_DAYS = 90;

/** One discharged client's records and the day they may be disposed of. */
export interface RetentionRecord {
  clientId: string;
  name: string;
  /** YYYY-MM-DD. */
  discharged: string;
  /** YYYY-MM-DD: the later of discharge plus the years, and the day the client reaches the age. */
  keepUntil: string;
  /** Why the records are kept past their date, or null. */
  hold: string | null;
}

/** GET /api/v1/settings/retention */
export interface RetentionPage {
  rules: RetentionRules;
  /** Past their date and not held, oldest first. */
  due: RetentionRecord[];
  /** Their date comes within RETENTION_SOON_DAYS. */
  soon: RetentionRecord[];
  held: RetentionRecord[];
  /** Discharged clients whose records are still kept. */
  kept: number;
}

// ---------------------------------------------------------------------------
// Clinical note templates (VISIT-07, PLAT-07)

/**
 * The kinds of field a clinical note can have. behaviors picks from the target
 * behaviors in the client's plan; plan_steps picks from the steps of the
 * client's final plan for the visit's service (a crisis visit: the crisis
 * plan's de-escalation steps).
 */
export const NOTE_FIELD_KINDS = ["short_text", "long_text", "choice", "multi_choice", "number", "yes_no", "behaviors", "plan_steps"] as const;
export type NoteFieldKind = (typeof NOTE_FIELD_KINDS)[number];
/** The kinds that need a list of options. */
export const NOTE_CHOICE_KINDS = ["choice", "multi_choice"] as const satisfies readonly NoteFieldKind[];

/** Limits on a template, checked by the API and shown in the editor. */
export const NOTE_TEMPLATE_LIMITS = { fields: 40, label: 80, hint: 160, options: 20, option: 60, name: 80, minSentences: 10 } as const;

/** One field of a clinical note. The key stays the same across versions, so answers line up. */
export interface NoteField {
  key: string;
  label: string;
  kind: NoteFieldKind;
  required: boolean;
  /** One line under the label that says what goes here. */
  hint?: string;
  /** For choice and multi_choice: what can be picked. */
  options?: string[];
  /** For long_text: the fewest sentences a signed note may have here (1 to 10). An empty optional field is still fine. */
  minSentences?: number;
}

/** VISIT-07: the current version of one service's note template. Each save is a new version; notes keep theirs. */
export interface NoteTemplate {
  id: string;
  service: ClientService;
  name: string;
  version: number;
  fields: NoteField[];
  /** The day this version was saved, in the agency's time zone. */
  savedOn: string;
  savedBy: { id: string; name: string } | null;
}

/** GET /api/v1/settings/note-templates. */
export interface NoteTemplatesPage {
  templates: NoteTemplate[];
}

/** POST /api/v1/settings/note-templates (a service's first version) and PUT /api/v1/settings/note-templates/:service (a new version). */
export interface NoteTemplateInput {
  service?: ClientService;
  name: string;
  fields: NoteField[];
}

/** The kinds a service log field can have. Behaviors and plan steps go on the clinical note (D-140). */
export const LOG_FIELD_KINDS = ["short_text", "long_text", "choice", "multi_choice", "number", "yes_no"] as const satisfies readonly NoteFieldKind[];
/** The fields every service log knows. `performed` is on every template and always required. */
export const LOG_KEYS = { performed: "services_performed", details: "additional_details" } as const;
/** The form a service has until the office changes it. */
export const STANDARD_LOG_FIELDS = [
  { key: LOG_KEYS.performed, label: "Services performed", kind: "long_text", required: true },
  { key: LOG_KEYS.details, label: "Additional details", kind: "long_text", required: false },
] as const satisfies readonly NoteField[];

/** VISIT-28: the form one service log is written on. Version 0 is the standard form. */
export interface ServiceLogForm {
  version: number;
  fields: NoteField[];
}
/** VISIT-34: the form a visit's log is on, and the version its service's template is at now. They differ once a submitted log's template has changed. */
export interface VisitLogForm extends ServiceLogForm {
  newest: number;
}
/** VISIT-28: one service's current service log template. Every service has one: version 0, never saved, is the standard form. */
export interface ServiceLogTemplate extends ServiceLogForm {
  service: ClientService;
  savedOn: string | null;
  savedBy: { id: string; name: string } | null;
}
/** GET /api/v1/settings/service-log-templates, in the services' order. */
export interface ServiceLogTemplatesPage {
  templates: ServiceLogTemplate[];
}
/** PUT /api/v1/settings/service-log-templates/:service: a new version. */
export interface ServiceLogTemplateInput {
  fields: NoteField[];
}

/** What a web address serves. */
export const DOMAIN_KINDS = ["app", "field", "portal", "website", "card"] as const;
export type DomainKind = (typeof DOMAIN_KINDS)[number];

/** TEN-02: the app that serves each kind of address. The edge (Caddy) sends a request to this app's Service. */
export const DOMAIN_KIND_APP = {
  app: "staff",
  field: "field",
  portal: "portal",
  website: "site",
  card: "site",
} as const satisfies Record<DomainKind, string>;
export type EdgeApp = (typeof DOMAIN_KIND_APP)[DomainKind];

/** TEN-03: one of the agency's web addresses. Set up by Tendline. */
export interface AgencyDomain {
  host: string;
  kind: DomainKind;
  primary: boolean;
  /** The agency's DNS points at Tendline and the address is checked. */
  verified: boolean;
}

/** TEN-02: the kinds of address an agency's Owner adds on Settings: Domains. The console may add a card page too. */
export const OWNER_DOMAIN_KINDS = ["app", "field", "portal", "website"] as const satisfies readonly DomainKind[];

/** TEN-02 (0104): where an address stands after its last DNS check. */
export const DOMAIN_STATES = ["connected", "waiting", "wrong"] as const;
export type DomainState = (typeof DOMAIN_STATES)[number];

/**
 * TEN-02: what a DNS check found missing or wrong. *_missing: the record is
 * not there yet (still waiting). *_other: a record is there with another value,
 * given in `found`. taken: another agency holds the address. no_edge: this
 * server has no edge address to point at (EDGE_HOST).
 */
export const DOMAIN_PROBLEMS = ["pointer_missing", "token_missing", "pointer_other", "token_other", "taken", "no_edge"] as const;
export type DomainProblem = (typeof DOMAIN_PROBLEMS)[number];

/** One DNS record the agency adds where it bought the address. */
export interface DomainRecord {
  type: "CNAME" | "A" | "TXT";
  /** route: sends visitors to Tendline. own: proves the agency holds the address. */
  purpose: "route" | "own";
  /** The name as most DNS hosts want it, relative to the domain: "app", "_tendline.app", or "@" for the domain itself. */
  name: string;
  /** The full name, for hosts that want it whole. */
  fqdn: string;
  value: string;
}

/** TEN-02, TEN-06: one address with its setup steps and status, for Settings: Domains and the console. */
export interface DomainSetupRow {
  id: string;
  host: string;
  kind: DomainKind;
  isPrimary: boolean;
  verifiedAt: string | null;
  state: DomainState;
  problems: { code: DomainProblem; found: string | null }[];
  /** Empty for an address Tendline made itself, which needs no record. */
  records: DomainRecord[];
  checkedAt: string | null;
  /** TEN-02: Tendline made this address (a platform name). Only a platform admin can remove it, so an Owner can't lock their staff out. */
  byTendline: boolean;
}

/** GET /api/v1/settings/domains. */
export interface DomainsPage {
  domains: DomainSetupRow[];
}

/** POST /api/v1/settings/domains and /platform/tenants/{id}/domains: the address and the app it opens. */
export interface DomainInput {
  host: string;
  kind: DomainKind;
}

/** GET /api/v1/settings/branding. The rest of the branding is GET /api/v1/branding. */
export interface BrandingSettings {
  domains: AgencyDomain[];
}

/** GET /api/v1/settings/verification. */
export interface VerificationPage {
  rules: AgencyRules;
  /** APPR-01: last calendar month's approved visits, and how many were approved automatically. */
  lastMonth: { month: string; approved: number; automatic: number };
}

/** EXP-01: the day's first trip starts at the person's home address, or at the first visit (no miles). */
export const MILEAGE_STARTS = ["home", "first_visit"] as const;
export type MileageStart = (typeof MILEAGE_STARTS)[number];

/** EXP-04: a rate per mile and the day it starts. */
export interface MileageRate {
  id: string;
  /** Thousandths of a dollar: $0.725 is 725. */
  rateMills: number;
  effectiveFrom: string;
}

/** GET /api/v1/settings/mileage. Rates newest first. */
export interface MileagePage {
  today: string;
  rates: MileageRate[];
  /** The rate in effect today, if any. */
  currentRateId: string | null;
  rules: AgencyRules;
}

/** PLAT-07: the details the agency keeps itself (PATCH /api/v1/settings/general, only the fields sent change). */
export interface AgencyProfile {
  /** On invoices. */
  legalName: string | null;
  mainPhone: string | null;
  /** REF-01: where notices of a new referral go. */
  referralEmail: string | null;
  /** PLAT-10: the office address on one line, in every email's footer. */
  mailingAddress: string | null;
}

/** GET /api/v1/settings/general. The name, crisis line and language come with the agency's branding. */
/** PATCH /api/v1/settings/general/setup (PLAT-07): what people see and the agency's day. */
export interface AgencySetupInput {
  displayName: string;
  crisisLine: string | null;
  /** One of AGENCY_TIME_ZONES. */
  timeZone: AgencyTimeZone;
  defaultLanguage: "en" | "es";
}

export { contrastRatio, TEXT_CONTRAST_MIN } from "./contrast.ts";
export { isDialablePhone } from "./phone.ts";
export * from "./tasks.ts";
export * from "./clinical.ts";
export * from "./questions.ts";
export * from "./messages.ts";
export * from "./places.ts";
export * from "./centers.ts";
export * from "./authorizations.ts";
export * from "./record-tabs.ts";
export * from "./my-work.ts";
export * from "./list.ts";
export * from "./usage.ts";
export * from "./team-notes.ts";
export * from "./visit-context.ts";
export * from "./my-client.ts";
import type { VisitGoal } from "./clinical.ts";
import type { CourseStatus, LessonBody } from "./courses.ts";
import type { MyTravel } from "./my-work.ts";
import type { MyVisitContext, PlaceCheck } from "./visit-context.ts";
export * from "./incidents.ts";
export * from "./trends.ts";
export * from "./today-board.ts";
export * from "./courses.ts";
export { readMinutesOf } from "./read-minutes.ts";

/** PATCH /api/v1/settings/branding/contact (TEN-03). A blank value clears it. Pages are https addresses. */
export interface BrandingContactInput {
  shortName: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  privacyUrl: string | null;
  termsUrl: string | null;
}

/** PATCH /api/v1/settings/branding/colors (TEN-03): #rrggbb. No accent means the Tendline default. */
export interface BrandingColorsInput {
  primary: string;
  accent: string | null;
}

/** The two text colours the API picks from for text on the primary colour: the one that reads better. */
export const ON_PRIMARY_TEXT = ["#ffffff", "#111111"] as const;

/** PUT /api/v1/settings/branding/words (TEN-04): the agency's own name for a sidebar page, in both languages. */
export interface BrandingWordsInput {
  words: Record<string, { en: string; es: string }>;
}

export interface GeneralSettings {
  profile: AgencyProfile;
  /** IANA name, for example America/Los_Angeles. Set when Tendline sets the agency up. */
  timeZone: string;
}

/** Words the public reads, in both of the site's languages. Both or neither (WEB-07). */
export interface LocalText {
  en: string;
  es: string;
}

/**
 * WEB-07: what the agency's website footer shows that is set nowhere else
 * (GET/PATCH /api/v1/settings/website, only the fields sent change).
 * The phones, address, Regional Centers and vendor numbers come from General and Regional Centers.
 */
export interface WebsiteSettings {
  /** The address the public writes to. Not the referral inbox. */
  publicEmail: string | null;
  /** When the main phone is answered, for example "Weekdays 8 AM to 5 PM". */
  phoneHours: LocalText | null;
  /** One or two sentences under the agency's name: who it serves and where. */
  tagline: LocalText | null;
  /** The clinical lead's BACB certificate number, which anyone can look up. */
  bcbaCertificate: string | null;
  /** WEB-08: the brand images and photos the agency uploaded, one per slot at most. */
  images: SiteImage[];
  /** WEB-09: the people the agency shows on its website, in its order. Active staff only. */
  team: WebsiteTeamMember[];
  /** WEB-10: the home page sections, the top section first, then in the agency's order. Every kind is here once. */
  blocks: WebsiteBlock[];
  /** WEB-11: the roles the agency is hiring for, in its order. The public site shows only the open ones. */
  roles: JobOpening[];
  /** WEB-12: the ZIP codes the agency serves, each 5 digits or a 3-digit start, sorted. Empty: no ZIP check on the website. */
  serviceZips: string[];
  /** WEB-13: the agency's own words for each service, every kind once, in the shared order. */
  services: WebsiteService[];
  /** WEB-14: the about page. */
  about: WebsiteAbout;
  /** WEB-15: what people say about the agency, in its order. The public site shows only the ones shown. */
  testimonials: Testimonial[];
}

/** WEB-16: what a message from the website's contact page is about. The words are in @tendline/i18n. */
export const MESSAGE_TOPICS = ["services", "private_pay", "careers", "general"] as const;
export type MessageTopic = (typeof MESSAGE_TOPICS)[number];
export const MESSAGE_MAX = { name: 120, email: 200, phone: 40, body: 2000 } as const;

/** WEB-16: POST /public/messages. An email or a phone number, or both. */
export interface PublicMessageInput {
  name: string;
  email: string | null;
  phone: string | null;
  topic: MessageTopic;
  body: string;
  /** The language the visitor read the site in. */
  lang: "en" | "es";
  /** The form's own key, so a second click keeps one message. */
  key?: string;
}

/** WEB-16: a message from the website, as staff read it in Messages. */
export interface WebsiteMessage {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  topic: MessageTopic;
  body: string;
  lang: "en" | "es";
  receivedAt: LocalTime;
  /** Whole days it has waited for an answer. Null once it is done. */
  waitedDays: number | null;
  /** When someone marked it done, and who. Null while it waits. */
  doneAt: LocalTime | null;
  doneBy: string | null;
}
/** WEB-16 (D-160): a message that has waited this many whole days needs a look. */
export const MESSAGE_LATE_DAYS = 3;

export const MESSAGE_VIEWS = ["all", "open", "done"] as const;
export type MessageView = (typeof MESSAGE_VIEWS)[number];

export const MESSAGE_SORTS = ["name", "about", "received", "status"] as const;
export type MessageSort = (typeof MESSAGE_SORTS)[number];
/** Waiting ones start with the longest wait; the other views with the newest. */
export const messageSortStart = (view: MessageView): string => (view === "open" ? "received" : "-received");
/** WEB-16 (D-160): GET /website-messages, and POST /website-messages/search with `q` in the body. */
export const MESSAGE_LIST_QUERY = ["view", "topic", "sort", "size", "page"] as const;
export type MessageListQuery = Partial<Record<(typeof MESSAGE_LIST_QUERY)[number], string>>;

export interface WebsiteMessageList {
  items: WebsiteMessage[];
  /** Every message, whatever the topic or the words. */
  counts: Record<MessageView, number>;
  /** How many the filters and the words leave. */
  total: number;
  page: number;
  /** The ones that have waited MESSAGE_LATE_DAYS or more, longest first. */
  late: { id: string; name: string; topic: MessageTopic; waitedDays: number }[];
}

/** WEB-15: who said it. The words for each are in @tendline/i18n. */
export const TESTIMONIAL_ROLES = ["family", "caregiver", "provider", "staff", "coordinator"] as const;
export type TestimonialRole = (typeof TESTIMONIAL_ROLES)[number];
export const TESTIMONIAL_QUOTE_MAX = 600;
export const TESTIMONIAL_NAME_MAX = 60;
/** Quotes one agency can keep, shown and hidden. */
export const MAX_TESTIMONIALS = 30;
/** How many the home page section shows; the testimonials page shows all. */
export const HOME_TESTIMONIALS = 3;

/** WEB-15: what a person said about the agency, shown with their written agreement. */
export interface Testimonial {
  id: string;
  quote: LocalText;
  /** As the person agreed to be named, as "Maria G.". Null: the role alone. */
  name: string | null;
  role: TestimonialRole;
  /** The service the words are about. Null: the agency in general. */
  service: ClientService | null;
  /** 1 is first; quotes with the same number are newest first. */
  position: number;
  /** A hidden quote is kept but not on the website. */
  shown: boolean;
  /** When a staff member confirmed the person agreed in writing. */
  consentedAt: string;
}

/**
 * WEB-15: POST /settings/website/testimonials (consent: true is required) and
 * PATCH /settings/website/testimonials/:id (send only what changes).
 */
export interface TestimonialInput {
  quote: LocalText;
  name: string | null;
  role: TestimonialRole;
  service: ClientService | null;
  position: number;
  shown: boolean;
  consent: true;
}

/** WEB-14: one value, or one way the agency is different: a short title and a sentence or two. */
export interface WebsitePoint {
  title: LocalText;
  body: LocalText | null;
}

/** WEB-14: what the agency writes for its about page. A part left empty is left off the page. */
export interface WebsiteAbout {
  /** The line under the page heading. Null shows the default line. */
  intro: LocalText | null;
  /** Who the agency is and how it started. Paragraphs are split by blank lines. */
  story: LocalText | null;
  mission: LocalText | null;
  values: WebsitePoint[];
  /** "How we are different". */
  different: WebsitePoint[];
}

/** WEB-14: PATCH /settings/website/about. Send only the parts that change. */
export type WebsiteAboutInput = Partial<WebsiteAbout>;
export const ABOUT_INTRO_MAX = 300;
export const ABOUT_STORY_MAX = 4000;
export const ABOUT_MISSION_MAX = 600;
export const POINT_TITLE_MAX = 80;
export const POINT_BODY_MAX = 300;
export const MAX_POINTS = 6;

/** WEB-13: what the agency writes for one service on its services page. */
export interface WebsiteService {
  kind: ClientService;
  /** Shown on the website though not vendored: the home, program or family pays. Consulting and training only. */
  privatePay: boolean;
  /** Who the service is for, in one or two sentences. Null shows the default sentence. */
  summary: LocalText | null;
  /** More about the service. Paragraphs are split by blank lines. */
  body: LocalText | null;
  /** How it works, in order. Empty: no steps on the page. */
  steps: LocalText[];
}

/** WEB-13: PUT /settings/website/services/:kind. The whole service each time. */
export type WebsiteServiceInput = Omit<WebsiteService, "kind">;
export const SERVICE_SUMMARY_MAX = 300;
export const SERVICE_BODY_MAX = 2000;
export const SERVICE_STEP_MAX = 200;
export const MAX_SERVICE_STEPS = 6;

/** WEB-12: ZIP codes one agency can list. */
export const MAX_SERVICE_ZIPS = 400;

/** WEB-12: whether a 5-digit ZIP is in the list, as itself or by its first 3 digits. */
export function zipServed(serviceZips: readonly string[], zip: string): boolean {
  return /^\d{5}$/.test(zip) && serviceZips.some((z) => z === zip || (z.length === 3 && zip.startsWith(z)));
}

/** WEB-11: how much a role works. */
export const JOB_SCHEDULES = ["full_time", "part_time", "per_diem"] as const;
export type JobSchedule = (typeof JOB_SCHEDULES)[number];
export const JOB_TITLE_MAX = 80;
export const JOB_AREA_MAX = 80;
export const JOB_DESCRIPTION_MAX = 4000;
/** Roles one agency can keep, open and closed. */
export const MAX_JOB_OPENINGS = 30;

/** WEB-11: a role on the agency's careers page. */
export interface JobOpening {
  id: string;
  title: LocalText;
  /** Where the work is, as "Fresno and Madera counties". */
  area: LocalText;
  schedule: JobSchedule;
  /** What the job is and who fits it. Paragraphs are split by blank lines. */
  description: LocalText;
  /** Where to apply: an email address, a web address, or both. Neither: the public email, then the main phone. */
  applyEmail: string | null;
  applyUrl: string | null;
  /** 1 is first; roles with the same number are in title order. */
  position: number;
  /** A closed role is kept for next time but not shown. */
  open: boolean;
}

/** WEB-11: POST /settings/website/roles and PATCH /settings/website/roles/:id (send only what changes). */
export type JobOpeningInput = Omit<JobOpening, "id">;

/**
 * WEB-10: the home page sections. The agency turns each on or off, puts them
 * in its order and writes its own words. "hero" is always first and always on.
 * The crisis line and the footer are not blocks: no agency can hide them.
 */
export const WEBSITE_BLOCKS = ["hero", "facts", "audiences", "services", "team", "how", "area", "articles", "careers", "testimonials"] as const;
export type WebsiteBlockKind = (typeof WEBSITE_BLOCKS)[number];
/** The blocks the agency can move and turn off. */
export const MOVABLE_BLOCKS = WEBSITE_BLOCKS.filter((k): k is Exclude<WebsiteBlockKind, "hero"> => k !== "hero");
export type MovableBlockKind = (typeof MOVABLE_BLOCKS)[number];
/** The order and on/off a new agency starts with. */
export const DEFAULT_BLOCKS: { kind: MovableBlockKind; enabled: boolean }[] = [
  { kind: "facts", enabled: true },
  { kind: "audiences", enabled: true },
  { kind: "services", enabled: true },
  { kind: "team", enabled: true },
  { kind: "how", enabled: false },
  { kind: "area", enabled: true },
  { kind: "articles", enabled: true },
  { kind: "careers", enabled: true },
  { kind: "testimonials", enabled: true },
];
/** What each block lets the agency write. A block shows its default words where the agency wrote none. */
export const BLOCK_FIELDS: Record<WebsiteBlockKind, { title: boolean; body: boolean; facts: boolean; audiences: boolean }> = {
  hero: { title: true, body: true, facts: false, audiences: false },
  facts: { title: false, body: false, facts: true, audiences: false },
  audiences: { title: true, body: false, facts: false, audiences: true },
  services: { title: true, body: true, facts: false, audiences: false },
  team: { title: true, body: true, facts: false, audiences: false },
  how: { title: true, body: true, facts: false, audiences: false },
  area: { title: true, body: true, facts: false, audiences: false },
  articles: { title: true, body: false, facts: false, audiences: false },
  careers: { title: true, body: true, facts: false, audiences: false },
  testimonials: { title: true, body: false, facts: false, audiences: false },
};
/** The people the "who are you" block speaks to, one view each. */
export const AUDIENCES = ["coordinator", "family", "program"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const MAX_FACTS = 4;
export const BLOCK_TITLE_MAX = 120;
export const BLOCK_BODY_MAX = 400;
export const FACT_VALUE_MAX = 40;
export const FACT_LABEL_MAX = 80;

/** WEB-10: a short fact in the strip under the top section, as "Day and night" over "on-call crisis line". */
export interface WebsiteFact {
  value: LocalText;
  label: LocalText;
}

/** WEB-10: the agency's own words for one audience. Null keeps the default words. */
export interface AudienceText {
  audience: Audience;
  title: LocalText | null;
  body: LocalText | null;
}

/** WEB-10: one home page section. */
export interface WebsiteBlock {
  kind: WebsiteBlockKind;
  enabled: boolean;
  /** The agency's own heading and text; null shows the default words. */
  title: LocalText | null;
  body: LocalText | null;
  /** "facts" only. */
  facts: WebsiteFact[];
  /** "audiences" only: one entry per audience the agency wrote words for. */
  audiences: AudienceText[];
}

/** WEB-10: PATCH /settings/website/blocks/:kind. Send only what changes. */
export interface WebsiteBlockInput {
  enabled?: boolean;
  title?: LocalText | null;
  body?: LocalText | null;
  facts?: WebsiteFact[];
  audiences?: AudienceText[];
}

/** WEB-09: a person shown on the agency's website. */
export interface WebsiteTeamMember {
  staffId: string;
  name: string;
  title: LocalText;
  /** 1 is first; people with the same number are in name order. */
  position: number;
  /** A square portrait, or null until one is uploaded. */
  portrait: SiteImage | null;
}

/** WEB-09: PUT /settings/website/team/:staffId. */
export interface WebsiteTeamInput {
  title: LocalText;
  position: number;
}

/**
 * WEB-08: the agency's brand images. A logo is the full lockup (mark and
 * name); a wordmark is the name alone; an icon is the square mark. The _dark
 * ones are drawn for dark backgrounds, such as the website footer.
 */
export const BRAND_IMAGE_SLOTS = ["logo", "logo_dark", "icon", "wordmark", "wordmark_dark"] as const;
/** WEB-08: photos on the website: the home page's, and one beside each service. */
export const SITE_PHOTO_SLOTS = ["hero", "service_crisis", "service_fbs", "service_consulting", "service_training"] as const;
/** PLAT-01, TEN-03: the photo beside the sign-in form, uploaded on Settings: Branding. A photo like the website's. */
export const SIGN_IN_PHOTO_SLOT = "sign_in" as const;
export const SITE_IMAGE_SLOTS = [...BRAND_IMAGE_SLOTS, ...SITE_PHOTO_SLOTS, SIGN_IN_PHOTO_SLOT] as const;
/** WEB-09: every kind of stored image: the places above, and a person's portrait. */
export const STORED_IMAGE_SLOTS = [...SITE_IMAGE_SLOTS, "portrait"] as const;
export type StoredImageSlot = (typeof STORED_IMAGE_SLOTS)[number];
/** WEB-09: a portrait is kept square, this many pixels on a side, and must be at least PORTRAIT_MIN_SIZE. */
export const PORTRAIT_SIZE = 800;
export const PORTRAIT_MIN_SIZE = 400;
/** PLAT-12: a profile photo is kept square, this many pixels on a side, and must be at least PROFILE_PHOTO_MIN_SIZE. */
export const PROFILE_PHOTO_SIZE = 512;
export const PROFILE_PHOTO_MIN_SIZE = 128;
/**
 * PLAT-12: whose photo an upload is for, as the staff app's photo route names it:
 * the reader's own, a staff member's, a client's or a facility's.
 */
export const PHOTO_OWNERS = ["me", "staff", "clients", "facilities"] as const;
export type PhotoOwner = (typeof PHOTO_OWNERS)[number];
/** PUT and DELETE …/photo: the photo now, null when there is none. Opened at GET /photos/:id. */
export interface PhotoAnswer {
  photoId: string | null;
}
/**
 * PLAT-12, D-131: who agreed to a photo of an individual. A client's photo is kept only with consent on
 * file: who gave it and the day (form fields consentFrom and consentOn beside the file). Never required.
 */
export const PHOTO_CONSENT_FROM = ["self", "parent", "guardian", "conservator"] as const;
export type PhotoConsentFrom = (typeof PHOTO_CONSENT_FROM)[number];
export interface PhotoConsent {
  from: PhotoConsentFrom;
  on: string;
}
export type BrandImageSlot = (typeof BRAND_IMAGE_SLOTS)[number];
export type SitePhotoSlot = (typeof SITE_PHOTO_SLOTS)[number];
export type SiteImageSlot = (typeof SITE_IMAGE_SLOTS)[number];
/** The photo slot beside each service on the website. */
export const SERVICE_PHOTO_SLOT: Record<ClientService, SitePhotoSlot> = {
  crisis: "service_crisis",
  fbs: "service_fbs",
  consulting: "service_consulting",
  training: "service_training",
};
/** Brand images may be drawings (SVG); photos are pictures only. Read from the bytes, never the name. */
export const BRAND_IMAGE_TYPES = ["image/svg+xml", "image/png", "image/webp", "image/jpeg"] as const;
export const SITE_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type SiteImageType = (typeof BRAND_IMAGE_TYPES)[number];
export const BRAND_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const SITE_PHOTO_MAX_BYTES = 8 * 1024 * 1024;
/** A photo narrower than this looks soft on a wide screen. */
export const SITE_PHOTO_MIN_WIDTH = 1200;
/** A photo larger than this takes too much memory to resize: 40 megapixels. */
export const SITE_PHOTO_MAX_PIXELS = 40_000_000;
/** WEB-08: a photo is kept as WebP at most this wide, and also at each smaller width here, for phones. */
export const SITE_PHOTO_WIDTH = 1920;
export const SITE_PHOTO_SMALLER_WIDTHS = [640, 1280] as const;
/** The widths a photo is kept at: the smaller ones under its own width, then its own. */
export const sitePhotoWidths = (width: number): number[] => [...SITE_PHOTO_SMALLER_WIDTHS.filter((w) => w < width), width];

/**
 * WEB-08: one uploaded image. `src` is the website's own address for it, and
 * changes when the image is replaced. A photo is also at `src?w=<width>` for
 * each of sitePhotoWidths(width).
 */
export interface SiteImage {
  slot: StoredImageSlot;
  src: string;
  contentType: SiteImageType;
  /** Null for a drawing that gives no size. */
  width: number | null;
  height: number | null;
  /** What a photo shows, for people who cannot see it. Brand images are named by the agency's name instead. */
  alt: LocalText | null;
}

// ---------------------------------------------------------------------------
// Settings: audit log (PLAT-03)
// ---------------------------------------------------------------------------

/** What an audit entry records. The database holds the same list. */
export const AUDIT_ACTIONS = ["view", "create", "update", "export", "share", "sign", "sign_in", "sign_in_failed", "sign_out", "break_glass"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** The kinds of record an audit entry is about. */
export const AUDIT_ENTITIES = [
  "client",
  "authorization",
  "staff",
  "credential",
  "photo",
  "staff_document",
  "checklist",
  "import",
  "company_event",
  "visit",
  "plan",
  "on_call",
  "crisis_call",
  "referral",
  "invoice",
  "report",
  "hour_target",
  "holiday",
  "agency_settings",
  "regional_center",
  "vendor_service",
  "audit_log",
  "session",
  "note_template",
  "service_log_template",
  "plan_template",
  "team_member",
  "contact",
  "diagnosis",
  "document",
  "pay_period",
  "customer",
  "private_invoice",
  "course",
  "enrollment",
  "facility",
  "facility_session",
  "tenant_data",
  "support_access",
  "card",
  "content",
  "site_image",
  "website_team",
  "website_block",
  "website_service",
  "website_testimonial",
  "website_message",
  "job_opening",
  "agency_domain",
  "phone_call",
  "task",
  "report_deadline",
  "question",
  "goal",
  "time_kind",
  "time_entry",
  "incident",
  "incident_kind",
  "supervision",
  "time_off_kind",
  "time_off",
  "conversation",
  "message",
  "calendar_connection",
  "place_assignment",
  "special_report",
  "individual_note",
] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

/** The audit log's action filter. "change" is any add, change or signature. */
export const AUDIT_VIEWS = ["all", "view", "change", "export", "sign_in", "break_glass"] as const;
export type AuditView = (typeof AUDIT_VIEWS)[number];

/** How many days back the audit log looks. */
export const AUDIT_RANGES = [7, 30, 90] as const;
export type AuditRange = (typeof AUDIT_RANGES)[number];
/** D-159: what the log can be sorted by. It starts with the newest. */
export const AUDIT_SORTS = ["when", "who", "action"] as const;
export type AuditSort = (typeof AUDIT_SORTS)[number];
export const AUDIT_SORT_START = "-when";
/** PLAT-03: the longest custom range, in days, from the first day to the last. */
export const AUDIT_CUSTOM_MAX_DAYS = 366;

/**
 * The query keys GET /api/v1/settings/audit reads, also the page's URL.
 * from and to (YYYY-MM-DD, both or neither) pick a custom range in place of days.
 * Search words are never here: they go in the body of POST /settings/audit/search.
 */
export const AUDIT_LOG_QUERY = ["view", "days", "from", "to", "staff", "client", "sort", "size", "page", "export"] as const;
export type AuditLogQuery = Partial<Record<(typeof AUDIT_LOG_QUERY)[number], string>>;
/** POST /api/v1/settings/audit/search: the same filters, and the words typed (a person, an action, a record, a client's name or UCI). */
export type AuditSearch = AuditLogQuery & { q?: string };

/** Where an entry came from: a person in the staff or field app, Tendline support's console, or the system itself. */
export const AUDIT_SOURCES = ["staff", "field", "portal", "console", "system"] as const;
export type AuditSource = (typeof AUDIT_SOURCES)[number];

/** The query the audit log and its export take. */
export const AUDIT_QUERY = ["view", "days", "from", "to", "staff", "client", "sort", "size", "page"] as const;

/** One audit entry. Client data appears as initials only. */
/** PLAT-04: what a notice is about. The words come from the screens; the row holds none. */
export const NOTIFICATION_KINDS = [
  "authorization_ending",
  "authorization_units_low",
  "credential_expiring",
  "referral_due_soon",
  "referral_overdue",
  "referral_next_step",
  "visit_sent_back",
  "card_inactive_scan",
  "card_far_scans",
  "records_due",
  "content_reminder",
  "content_published",
  "card_reprint_needed",
  "task_assigned",
  "task_overdue",
  "task_moved",
  "report_due",
  "report_late",
  "question_asked",
  "question_answered",
  "time_sent_back",
  "incident_reported",
  "incident_reviewed",
  "time_off_approved",
  "time_off_declined",
  "message_received",
  "course_given",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** AUTH-04: an authorization alerts this many days before its end date. */
export const AUTH_ENDING_ALERT_DAYS = 30;
/** AUTH-04: and when the units left fall under this share of the units authorized. */
export const AUTH_UNITS_LOW_SHARE = 0.2;
/** STAFF-03: a credential alerts this many days before it expires. */
export const CREDENTIAL_ALERT_DAYS = [60, 30] as const;
/** VISIT-02: a working visit code checked in outside the distance this many times within CARD_FAR_SCAN_DAYS tells Operations. */
export const CARD_FAR_SCANS = 3;
export const CARD_FAR_SCAN_DAYS = 30;
/** REF-04: a referral alerts when less than this many hours are left to answer it. */
export const REFERRAL_DUE_SOON_HOURS = 4;
/** How many notices the list shows. */
export const NOTIFICATION_PAGE_SIZE = 50;
/** PLAT-04: a person whose every role is one of these works in the consultant app, so the email about their notices links there. */
export const FIELD_APP_ROLES: readonly StaffRole[] = ["consultant"];

/** One notice, as the reader may see it. CLIENT-01: a client is named in full for an Owner, Operations or the client's own BCBA or team, and by initials for anyone else. */
export interface Notification {
  id: string;
  kind: NotificationKind;
  at: LocalTime;
  read: boolean;
  /** Where to open the record. */
  href: string;
  /** What the notice is about, in a few words: a client "Kim, Dana" or "D.K.", or "CPR certificate · Jerome Batiste". Null when the record is gone. */
  subject: string | null;
  /** The service of an authorization or referral notice. */
  service: ClientService | null;
  /** Days left, for a credential. */
  days: number | null;
}

/** GET /api/v1/me/notifications */
export interface NotificationList {
  unread: number;
  items: Notification[];
}

/** One day's notices under its heading: "today", "yesterday", or the day itself. */
export interface NoticeDay {
  day: string;
  when: "today" | "yesterday" | "earlier";
  items: Notification[];
}

/**
 * PLAT-04: the notices, newest first, cut into days on the reader's clock, for
 * the staff and consultant Notices pages. The API already sends each notice's
 * time in the reader's zone (D-26), so `today` is the reader's day.
 */
export function noticeDays(items: readonly Notification[], today: string): NoticeDay[] {
  const before = new Date(`${today}T00:00:00Z`);
  before.setUTCDate(before.getUTCDate() - 1);
  const yesterday = before.toISOString().slice(0, 10);
  const days: NoticeDay[] = [];
  for (const n of items) {
    let last = days.at(-1);
    if (last?.day !== n.at.day) {
      last = { day: n.at.day, when: n.at.day === today ? "today" : n.at.day === yesterday ? "yesterday" : "earlier", items: [] };
      days.push(last);
    }
    last.items.push(n);
  }
  return days;
}

/** GET /api/v1/settings/data-export/history: PLAT-06, the last downloads of all agency data, newest first. */
export interface DataExportRecord {
  at: LocalTime;
  /** The person, or null when they no longer have a staff record. */
  by: string | null;
}
/** How many past downloads the data export page lists. */
export const DATA_EXPORT_HISTORY = 10;

/** D-165: which part of a visit an entry is about. */
export const AUDIT_VISIT_PARTS = ["receipt", "log", "place", "goals", "behavior", "note", "voice"] as const;
export type AuditVisitPart = (typeof AUDIT_VISIT_PARTS)[number];

/** D-166: two-step sign-in turned on or off, or new backup codes made. */
export const TWO_STEP_CHANGES = ["on", "off", "codes"] as const;
export type TwoStepChange = (typeof TWO_STEP_CHANGES)[number];

export interface AuditEntry {
  id: string;
  at: LocalTime;
  /** The person, or null for Tendline support and the system. */
  actor: { id: string; name: string } | null;
  source: AuditSource;
  action: AuditAction;
  entity: AuditEntity;
  entityId: string | null;
  client: { id: string; initials: string } | null;
  /** The record's own name when it has one: a staff member, Regional Center, service or holiday, or a referral's initials. */
  name: string | null;
  /** Who used the family portal, by initials; null for everyone else. */
  contact: string | null;
  /** Safe facts kept with the entry: the report read, the list opened, the fields changed, the reason for break-glass. Never client data. */
  detail: { report?: string; list?: string; fields?: string[]; status?: string; reason?: string; count?: number; course?: string; lesson?: number; completed?: boolean; ended?: boolean; certificate?: boolean; event?: "started" | "ended" | "left" | "checked" | "removed" | "sent"; host?: string; ticket?: string; operator?: string; until?: string; card?: string; replaced?: string; version?: number; kind?: string; staffId?: string; facilityId?: string;
    /** D-165: miles and expenses, before and after; the part of the visit; and an approved log sent back to review by the change. */
    miles?: { now: number; was: number | null }; expense?: { did: "added" | "changed" | "removed"; category: ExpenseCategory; cents: number; wasCents: number | null };
    part?: AuditVisitPart; reopened?: boolean;
    /** D-166: signed out, or support access left, for being idle; and what changed about two-step sign-in. */
    idle?: boolean; twoStep?: TwoStepChange };
}

/** GET /api/v1/settings/audit */
export interface AuditLog {
  /** The agency's today, YYYY-MM-DD. */
  today: string;
  items: AuditEntry[];
  total: number;
  page: number;
  pageSize: number;
  view: AuditView;
  days: AuditRange;
  /** PLAT-03: the custom range shown, agency days, both ends kept; null when `days` is used. */
  range: { from: string; to: string } | null;
  /** True when search words narrowed the list. The words are never sent back. */
  searched: boolean;
  /** Filters on one person or one client, with what to call them. */
  staff: { id: string; name: string } | null;
  client: { id: string; initials: string } | null;
  /** Entries in the range for each action filter, with the person, client and kind filters applied. */
  counts: Record<AuditView, number>;
  /** Tendline support's break-glass entries in the last `days` days: the range, or 30 days when the range is shorter. */
  breakGlass: { days: number; count: number; last: LocalTime | null };
  /** People who have entries, to filter by. */
  people: { id: string; name: string }[];
}

/**
 * VISIT-07: one answer on a clinical note. Text for short and long text and a
 * choice; a list for several choices and behaviors; a number; true or false for yes/no.
 */
export type NoteAnswer = string | string[] | number | boolean;
/** A note's answers, by field key. A field with no answer is left out. */
export type NoteAnswers = Record<string, NoteAnswer>;
export const NOTE_ANSWER_LIMITS = { shortText: 200, longText: 5000, behaviors: 30, behavior: 80, steps: 30, step: 200 } as const;

/** What a note's plan fields pick from: the plan's target behaviors and its steps. IndividualNotePage carries both. */
export interface NotePlanChoices {
  behaviors: readonly string[];
  steps: readonly string[];
}

/** VISIT-07, D-128: a note about one individual. A draft until it is submitted; then it never changes. */
export interface IndividualNote {
  id: string;
  /** 1. Notes written before D-128 have one more for each change after a send-back. */
  version: number;
  answers: NoteAnswers;
  savedAt: LocalTime;
  submittedAt: LocalTime | null;
  submittedBy: { id: string; name: string } | null;
  aiDrafted: boolean;
}

/** Visit statuses whose service log the consultant can still change: what was recorded, before it is submitted or after a send-back. */
export const VISIT_OPEN_STATUSES = ["in_progress", "sent_back"] as const satisfies readonly VisitStatus[];

/** Why a visit's note can't be changed now: no service kind, no template, submitted, the visit not started, or cancelled. */
export const NOTE_LOCKS = ["no_kind", "no_template", "not_started", "submitted", "closed"] as const;
export type NoteLock = (typeof NOTE_LOCKS)[number];

/** GET /api/v1/visits/:id/note. Every read is audited (PLAT-03). */
/**
 * How much one effect in a consequence list matters (components.md,
 * ConsequenceDialog): a main effect, something that must be resolved, or
 * what does not change.
 */
export const IMPACT_TONES = ["main", "resolve", "none"] as const;
export type ImpactTone = (typeof IMPACT_TONES)[number];

/** One effect: a short bold result and a plain detail. */
export interface ImpactLine {
  tone: ImpactTone;
  result: string;
  detail: string;
}

/** GET …/impact: what an action will do, worked out on the server before the person confirms it. Always ends with what does not change. */
export interface Impact {
  lines: ImpactLine[];
}

export interface IndividualNotePage {
  visit: VisitSummary;
  /** The template version the note is written on: the note's own, or the current one for a new note. */
  template: NoteTemplate | null;
  note: IndividualNote | null;
  /** Target behaviors from the client's newest final plan, for a behaviors field. */
  behaviors: string[];
  /** The step titles of the client's newest final plan for the visit's service, for a plan_steps field. */
  steps: string[];
  /** Null when the note can be changed. */
  lock: NoteLock | null;
  /** APPR-02: the latest send-back while the visit is sent back, so the consultant sees what to fix in the service log. */
  sentBack: ApprovalEntry | null;
  /** VISIT-25: what was added under the submitted note, oldest first. */
  addenda: NoteAddendum[];
  /** The reader did the visit and wrote its note, so they add an addendum once it is submitted. */
  mine: boolean;
}

/** VISIT-25: an addition under a submitted note, by its writer. It never changes. */
export interface NoteAddendum {
  id: string;
  body: string;
  at: LocalTime;
  by: { id: string; name: string };
}
/** The most an addendum holds. */
export const NOTE_ADDENDUM_LIMIT = 5000;

/** POST /api/v1/notes/:id/addenda. The answer is every addendum of the note, oldest first. */
export interface NoteAddendumInput {
  body: string;
}

/**
 * VISIT-24 (D-128): a note about an individual with no visit, as its writer works on it. GET /api/v1/notes/:id, and
 * GET /api/v1/me/clients/:id/notes/new?template= for one not saved yet (id and note null). POST /api/v1/me/clients/:id/notes
 * saves it the first time ({ templateId, answers }); PUT /api/v1/notes/:id saves the draft; POST .../submit submits it.
 */
export interface IndividualNoteDraft extends NotePlanChoices {
  id: string | null;
  client: { id: string; firstName: string; lastName: string };
  /** The visit a note of the reader's belongs to: its note is written from the visit. Null for a note with no visit. */
  visitId: string | null;
  template: NoteTemplate;
  note: IndividualNote | null;
  /** Null when the note can be changed. */
  lock: NoteLock | null;
}

/** POST /api/v1/me/clients/:id/notes. */
export interface NewIndividualNoteInput {
  templateId: string;
  answers: NoteAnswers;
}

/** One of the reader's own clinical notes (VISIT-24). */
export interface MyNoteRow {
  id: string;
  /** Null for a note with no visit. */
  visitId: string | null;
  client: { id: string; firstName: string; lastName: string };
  /** The visit's service, or the template's name for a note with no visit. */
  service: string;
  /** When the visit started, or when the note was started for one with no visit. */
  start: LocalTime;
  savedAt: LocalTime;
  submittedAt: LocalTime | null;
  addenda: number;
}

/**
 * GET /api/v1/me/notes?status&sort&size&page: the reader's own notes in one list (D-151), the drafts they can still
 * finish first, then the submitted ones, newest first, or by one of MY_NOTE_SORTS, a page at a time. POST /api/v1/me/notes/search (`MyNoteSearch`)
 * gives the same by the words typed.
 */
export interface MyNotes {
  today: string;
  items: MyNoteRow[];
  counts: Record<"all" | "drafts" | "submitted", number>;
  /** How many the status, or the words, leave. */
  total: number;
  page: number;
}
/** The individual's name or UCI. It goes in the body, never a URL. */
export interface MyNoteSearch {
  q: string;
  status?: string;
  sort?: string;
  size?: string;
  page?: string;
}
export const MY_NOTE_SORTS = ["name", "date", "service", "state"] as const;
export type MyNoteSort = (typeof MY_NOTE_SORTS)[number];
export const MY_NOTE_SORT_START = "state";

/** PUT /api/v1/visits/:id/note: the draft as it stands. POST .../note/submit takes no body. */
export interface IndividualNoteInput {
  answers: NoteAnswers;
}

/** PLAT-01: staff passwords are long enough that a phrase works. */
export const MIN_PASSWORD_LENGTH = 12;
/** PLAT-01: a set-password link from an invite or a reset lasts a day. */
export const SET_PASSWORD_HOURS = 24;
/** PLAT-01: after a reset link is sent, "Send it again" waits this long before it can be pressed again. */
export const RESEND_WAIT_SECONDS = 30;
/**
 * POST /api/v1/auth/set-password-link { token }: whether a set-password link still works, checked
 * when the page opens without using it up, and the account it sets the password for.
 */
export type SetPasswordLink = { valid: true; email: string } | { valid: false };
/** PORTAL-01: a sign-in code lasts 10 minutes and allows 5 tries. */
export const CODE_MINUTES = 10;
/** PLAT-01 automatic logoff (hipaa-compliance.md): every sign-in ends 12 hours after it was made, used or not. */
export const SESSION_HOURS = 12;
/** PLAT-01 automatic logoff: the office app, the family portal and the console sign a person out after 15 minutes without use. */
export const IDLE_MINUTES = 15;
/**
 * PLAT-01, D-61: the idle limit this server uses, from IDLE_MINUTES in its environment. Unset is
 * 15 minutes. A longer limit is for dev only (TENDLINE_ENV=dev, made-up data), so a person reviewing
 * pages is not signed out while a fix is built; it can never pass the 12-hour sign-in. Anywhere
 * else a longer limit, or a value that is not a whole number of minutes, stops the server.
 */
export function idleMinutesFrom(env: Readonly<Record<string, string | undefined>>): number {
  const raw = env.IDLE_MINUTES?.trim();
  if (!raw) return IDLE_MINUTES;
  const minutes = Number(raw);
  if (!Number.isInteger(minutes) || minutes < 1) throw new Error(`IDLE_MINUTES must be a whole number of minutes, not "${raw}"`);
  if (minutes > IDLE_MINUTES && env.TENDLINE_ENV !== "dev") throw new Error(`IDLE_MINUTES over ${IDLE_MINUTES} is for dev only (TENDLINE_ENV=dev)`);
  if (minutes > SESSION_HOURS * 60) throw new Error(`IDLE_MINUTES cannot pass the ${SESSION_HOURS}-hour sign-in`);
  return minutes;
}
/** PLAT-01 automatic logoff: the consultant app locks after 5 minutes without use, and opens again with the lock code the person set on that phone. */
export const LOCK_MINUTES = 5;
/**
 * PLAT-01, D-61: the lock limit this server uses, from LOCK_MINUTES in its environment. Unset is
 * 5 minutes. A longer limit is for dev only (TENDLINE_ENV=dev, made-up data), so a person reviewing
 * pages is not locked out while a fix is built; it can never pass the 12-hour sign-in. Anywhere
 * else a longer limit, or a value that is not a whole number of minutes, stops the server.
 */
export function lockMinutesFrom(env: Readonly<Record<string, string | undefined>>): number {
  const raw = env.LOCK_MINUTES?.trim();
  if (!raw) return LOCK_MINUTES;
  const minutes = Number(raw);
  if (!Number.isInteger(minutes) || minutes < 1) throw new Error(`LOCK_MINUTES must be a whole number of minutes, not "${raw}"`);
  if (minutes > LOCK_MINUTES && env.TENDLINE_ENV !== "dev") throw new Error(`LOCK_MINUTES over ${LOCK_MINUTES} is for dev only (TENDLINE_ENV=dev)`);
  if (minutes > SESSION_HOURS * 60) throw new Error(`LOCK_MINUTES cannot pass the ${SESSION_HOURS}-hour sign-in`);
  return minutes;
}
/** The lock code is 6 digits; 5 wrong tries sign the person out. */
export const LOCK_CODE_LENGTH = 6;
export const LOCK_TRIES = 5;
/** The sign-in page says why a session ended: ?out=idle after the idle limit, ?out=locked after too many wrong lock codes. */
export const IDLE_OUT = "idle";
export const LOCKED_OUT = "locked";
/** The API's error code when it ended a session for being idle. */
export const SIGNED_OUT_IDLE = "SIGNED_OUT_IDLE";
/** D-166: sent ("1") with a sign-out the browser makes because nobody used it, so the audit log says so. */
export const IDLE_HEADER = "x-tendline-idle";

/** GET /api/v1/me: the signed-in staff member (PLAT-01). */
export interface Me {
  id: string;
  name: string;
  email: string;
  title: string;
  roles: StaffRole[];
  /** VISIT-11: the address of this agency's consultant app, where visits are checked in on a phone. Null when it has none. */
  visitApp?: string | null;
  /** D-175: whether the agency pays for miles, so the consultant app knows what to name and show. */
  milesPaid: boolean;
  /** PLAT-12: their own photo; null shows their initials. Support access has none. */
  photoId?: string | null;
  /** TEN-10: set when a Tendline operator is in the agency under support access, not a staff member. */
  support?: SupportAccess;
}

/** TEN-10, D-32: a Tendline operator inside one agency's staff app, under an approved break-glass grant. */
export interface SupportAccess {
  requestId: string;
  operatorName: string;
  access: BreakGlassAccess;
  /** When the grant ends (ISO 8601). Access stops then, or sooner if it is ended. */
  endsAt: string;
}

/** POST /api/v1/platform/requests/:id/open: the one-time link into the agency's staff app. Works once, for one minute. */
export interface SupportLink {
  url: string;
}

/** POST /api/v1/support/enter: the support session the staff app keeps in its cookie, and what it allows. */
export interface SupportEntered {
  token: string;
  access: SupportAccess;
}

/** The staff app's cookie that holds a support session (TEN-10). In production it carries the __Secure- prefix. */
export const SUPPORT_COOKIE = "tendline.support";

/** GET and PATCH /api/v1/me/preferences (NAV-05, NAV-08): the person's sidebar choices. */
export interface MyPreferences {
  /** null until the person chooses, so the screen width decides. */
  sidebarCollapsed: boolean | null;
  showPinned: boolean;
  /** VISIT-11, PLAT-02: the language the apps show. null until the person chooses: the agency's default language. */
  language: "en" | "es" | null;
  /** How the person's own title reads in Spanish on the family portal (kept on their staff record). */
  titleForm: TitleForm;
}
export type MyPreferencesInput = Partial<MyPreferences>;

/** The most clients one person can pin to the sidebar (NAV-08). */
export const MAX_PINS = 5;

/**
 * GET /api/v1/me/pins (NAV-08): the person's pinned clients still in their scope,
 * oldest pin first. Initials and services only: no name, address or diagnosis.
 */
export interface PinnedClientRow {
  clientId: string;
  initials: string;
  services: ClientService[];
}

/** The drive to one of today's visits or facility sessions, from the stop before it or the person's start point (VISIT-01). */
export interface MyDrive {
  /** The visit or the session it goes to. */
  stopId: string;
  miles: number;
  /** Driving time in whole minutes. */
  minutes: number;
  /** Straight-line estimate (local development only). */
  estimated: boolean;
  /** "07:50": when to leave to arrive on time, the drive plus 5 minutes, rounded down to 5 minutes. */
  leaveBy: string;
  /** The person has checked in there, so the drive is behind them. */
  done: boolean;
}

/** VISIT-01: where one of the day's visits or facility sessions is. */
export interface MyStop {
  id: string;
  /** The facility's name; null for a visit at home or in the community. */
  facility: string | null;
  /** The facility's address, or the client's for a visit at home; null once it is done, and when there is none on file. A client's address never goes to a map app. */
  address: { line: string; city: string | null } | null;
  /** The client's final plan with crisis steps; null when there is none, and for a session. */
  planId: string | null;
  /** Not checked into 15 minutes after its start. */
  late: boolean;
}

/** GET /api/v1/me/day: the signed-in consultant's Today screen (VISIT-01, VISIT-07). */
export interface MyDay {
  today: string;
  person: { id: string; name: string };
  /** Today's visits, not cancelled, in time order. */
  visits: VisitSummary[];
  /** The drive to each of today's stops, visits and facility sessions, where both ends are on the map. */
  drives: MyDrive[];
  /** Where each of today's stops and the `next` visit is, and the crisis plan to open there. */
  stops: MyStop[];
  /** The first visit after today, once nothing is left to do today; null while something is, or when none is booked. */
  next: VisitSummary | null;
  /** Today's visits whose client's address changed after this person's last visit with them. */
  newAddress: string[];
  /** This week, Monday to Sunday: minutes of checked-in work, visits and facility sessions, the one under way so far; the minutes booked; and the miles recorded at check-out. */
  week: { minutes: number; booked: number; miles: number };
  /** Earlier visits checked out and not submitted yet, oldest first (D-128). */
  toSubmit: VisitSummary[];
  /** APPR-03: what the reviewer wrote on each visit sent back, today's and earlier. */
  sentBack: { visitId: string; by: string | null; words: string }[];
  /** CRISIS-01: the person's on-call shift now, or their next one in the coming week. */
  onCall: { start: LocalTime; end: LocalTime; now: boolean } | null;
  /** VISIT-10: today's facility sessions, not cancelled, in time order. */
  sessions: FacilitySession[];
  /** VISIT-01: the units left on the authorization of each of today's visits still to do, not started or not checked out, and of the `next` visit (the consultant's own_units_left scope). */
  unitsLeft: MyUnitsLeft[];
}

/** VISIT-01: units left on a visit's authorization, as the field client page shows them; no authorization number. */
export interface MyUnitsLeft {
  visitId: string;
  /** In the visit's month when they are for each month (D-177). */
  left: number;
  /** All the units of the authorization, or of each month. */
  authorized: number;
  unitsPeriod: UnitsPeriod;
  unit: ServiceUnit;
  endDate: string;
}

/** PAY-02: a pay period is open until it is exported; then it is locked. */
export const PAY_PERIOD_STATUSES = ["open", "exported"] as const;
export type PayPeriodStatus = (typeof PAY_PERIOD_STATUSES)[number];

/**
 * A row of GET /api/v1/payroll. For an open period the totals are what an
 * export would hold now; for an exported one, what it held.
 */
export interface PayPeriodSummary {
  id: string;
  startsOn: string;
  endsOn: string;
  status: PayPeriodStatus;
  exportedOn: string | null;
  exportedBy: { id: string; name: string } | null;
  staff: number;
  visits: number;
  /** Facility sessions paid by their hours (VISIT-10). */
  sessions: number;
  hours: number;
  miles: number;
  mileageCents: number;
  /** EXP-01: miles with no mileage rate on their day. The period can't be exported until there is one. */
  unratedMiles: number;
  expensesCents: number;
}

/** VISIT-10: a facility session's pay code starts with this, then its service: "FACILITY-TRAINING". */
export const SESSION_PAY_CODE_PREFIX = "FACILITY-";
/** The pay code a facility session is paid under until the payroll format is known (Q-09). */
export const sessionPayCode = (service: PrivatePayService) => `${SESSION_PAY_CODE_PREFIX}${service.toUpperCase()}`;
/** The line pays facility sessions, not visits. */
export const isSessionLine = (l: { payCode: string }) => l.payCode.startsWith(SESSION_PAY_CODE_PREFIX);

/** PAY-01: one line of the export, per staff member, day and pay code. */
export interface PayLine {
  staff: { id: string; name: string };
  day: string;
  /** The service's Regional Center code until T&K's payroll pay codes are known (Q-09); a session line's is sessionPayCode. */
  payCode: string;
  /** The visits on the line, or the facility sessions on a session line. */
  visits: number;
  hours: number;
  miles: number;
  mileageCents: number;
  /** EXP-01: miles with no mileage rate on their day, so nothing pays them yet. Never in an exported line. */
  unratedMiles: number;
  expensesCents: number;
  /** Dated before the period: approved after its own period was exported (PAY-02). */
  late: boolean;
}

/**
 * PAY-01 (D-108): what still waits before a period that has ended is exported,
 * the facts behind "Before you export". Each is a count in the period's dates.
 */
export interface PayChecks {
  /** Visits in the period that have happened but are not approved yet: they wait for a later period. */
  waiting: number;
  /** Facility sessions in the period checked into and never ended: they are not paid until they end. */
  openSessions: number;
  /** TIME-04: time outside visits in the period not approved yet: it waits for a later period. */
  waitingTime: number;
  /** PTO-05: time off asked for in the period and not decided yet. */
  waitingTimeOff: number;
}

/** GET /api/v1/payroll/:id: the period and its lines, oldest day first. */
export interface PayPeriodDetail extends PayPeriodSummary, PayChecks {
  lines: PayLine[];
  /** PAY-03 (payroll_direct add-on): the provider an exported period can be sent to, or null for the CSV only. */
  direct: { provider: string } | null;
  /** PAY-03: when the period was sent to the provider, and the provider's reference for it. */
  pushed: { on: string; by: { id: string; name: string } | null; provider: string; reference: string } | null;
  /** The agency's today. A period can be exported once it has ended. */
  today: string;
}

/**
 * GET /api/v1/payroll: every period, newest first, and the dates the next one
 * would cover. PAY-01 (D-108): once there is a period, the read makes the ones
 * after it, at the same length, up to the one holding today.
 */
export interface PayrollOverview {
  periods: PayPeriodSummary[];
  /** The oldest open period that has ended, with its checks and late lines: the one to export next. */
  toExport: (PayPeriodSummary & PayChecks & { late: number }) | null;
  next: { startsOn: string; endsOn: string };
  today: string;
}

/** POST /api/v1/payroll: open a pay period. At most 32 days; periods can't overlap. */
export interface PayPeriodInput {
  startsOn: string;
  endsOn: string;
}

/** BILL-07: the services billed to a facility or agency directly, not to a Regional Center. */
export const PRIVATE_PAY_SERVICES = ["consulting", "training"] as const satisfies readonly ClientService[];
export type PrivatePayService = (typeof PRIVATE_PAY_SERVICES)[number];
/** What a customer's rate is for: an hour of work, or a whole session such as a training. */
export const PRIVATE_PAY_UNITS = ["hour", "session"] as const;
export type PrivatePayUnit = (typeof PRIVATE_PAY_UNITS)[number];
/** How each service is usually billed: what a new customer's first rate starts on. */
export const PRIVATE_PAY_USUAL_UNIT = { consulting: "hour", training: "session" } as const satisfies Record<PrivatePayService, PrivatePayUnit>;
/** A draft until issued; then it is paid or void. */
export const PRIVATE_INVOICE_STATUSES = ["draft", "issued", "paid", "void"] as const;
export type PrivateInvoiceStatus = (typeof PRIVATE_INVOICE_STATUSES)[number];
/** The tabs of the private-pay list. Open is drafts and issued invoices not paid yet. */
export const PRIVATE_INVOICE_VIEWS = ["all", "open", "paid", "void"] as const;
export type PrivateInvoiceView = (typeof PRIVATE_INVOICE_VIEWS)[number];
/** What an email about an invoice was: the invoice itself, or a reminder that it is late (D-109). */
export const PRIVATE_INVOICE_EMAILS = ["invoice", "reminder"] as const;
export type PrivateInvoiceEmailKind = (typeof PRIVATE_INVOICE_EMAILS)[number];

/** A customer as a choice in a form. */
export interface CustomerOption {
  id: string;
  name: string;
  email: string | null;
  termsDays: number;
}

/** A customer's rate for a service from a day on. */
export interface CustomerRateOut {
  id: string;
  service: PrivatePayService;
  unit: PrivatePayUnit;
  rateCents: number;
  effectiveFrom: string;
  /** The rate in effect today for its service. */
  current: boolean;
  /** Starts after today, so it can still be removed. */
  upcoming: boolean;
}

/** A row of GET /api/v1/private-pay/customers. */
export interface CustomerSummary extends CustomerOption {
  contactName: string | null;
  city: string | null;
  active: boolean;
  /** The rates in effect today, one per service at most. */
  rates: CustomerRateOut[];
  /** Any rate at all, one that starts later included. */
  hasRates: boolean;
  /** Still owed on issued and part-paid invoices, and the part of it past due. */
  openCents: number;
  overdueCents: number;
  /** The first due date among what is owed, and the days it is past; null and 0 with nothing owed or late. */
  dueOn: string | null;
  daysLate: number;
  /** Finished sessions on no invoice (D-109). */
  unbilled: UnbilledWork | null;
}

/** A place on Community partners that nobody is billed for yet. */
export interface PlaceToBill {
  id: string;
  name: string;
  city: string;
}

export interface CustomerList {
  customers: CustomerSummary[];
  /** Active places with no customer, to add one from (D-110). */
  places: PlaceToBill[];
  today: string;
}

export interface CustomerDetail extends CustomerSummary {
  phone: string | null;
  addressLine: string | null;
  state: string | null;
  zip: string | null;
  /** Every rate, newest first. */
  allRates: CustomerRateOut[];
  invoices: PrivateInvoiceSummary[];
  /** The places billed to them. */
  places: { id: string; name: string; type: FacilityType; clients: number }[];
  /** Days from the invoice date to the last payment, on average, over invoices paid in full. Null with none. */
  usualDaysToPay: number | null;
  today: string;
}

/** PATCH /api/v1/private-pay/customers/:id. A blank field clears it. */
export interface CustomerInput {
  name?: string;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  termsDays?: number;
  active?: boolean;
}

/**
 * POST /api/v1/private-pay/customers (D-110). With a place, its name, phone and
 * address fill what is left out, and the place is billed to the new customer.
 * One rate per service at most. They start today, or on the day of the place's
 * first finished session nobody billed.
 */
export interface NewCustomerInput extends CustomerInput {
  facilityId?: string;
  rates?: Omit<CustomerRateInput, "effectiveFrom">[];
}

/** POST /api/v1/private-pay/customers/:id/rates. The first can start any day; others start after today, or before the first. */
export interface CustomerRateInput {
  service: PrivatePayService;
  unit: PrivatePayUnit;
  rateCents: number;
  effectiveFrom: string;
}

/** A row of the private-pay list. */
export interface PrivateInvoiceSummary {
  id: string;
  /** Null while a draft. */
  number: number | null;
  status: PrivateInvoiceStatus;
  customer: { id: string; name: string };
  memo: string | null;
  issuedOn: string | null;
  dueOn: string | null;
  amountCents: number;
  /** All payments together, and the last day paid. Null with no payment. */
  paidCents: number | null;
  paidOn: string | null;
  emailedTo: string | null;
  emailedOn: string | null;
  /** What is still owed: all of it while issued, the rest when paid in part, 0 for a draft, a void invoice or one paid in full. */
  owedCents: number;
  /** Something is still owed and the due date has passed. */
  overdue: boolean;
  /** Days past the due date; 0 when not overdue. */
  daysLate: number;
  /** The last day a reminder was emailed. */
  remindedOn: string | null;
  lineCount: number;
}

export interface PrivateInvoiceLineOut {
  id: string;
  day: string;
  service: PrivatePayService;
  unit: PrivatePayUnit;
  description: string;
  quantity: number;
  rateCents: number;
  amountCents: number;
}

/** One payment on an invoice. */
export interface PrivatePaymentOut {
  id: string;
  amountCents: number;
  paidOn: string;
  note: string | null;
  recordedBy: string | null;
}

/** One email sent about an invoice. */
export interface PrivateInvoiceEmailOut {
  id: string;
  kind: PrivateInvoiceEmailKind;
  to: string;
  on: string;
  by: string | null;
}

/** GET /api/v1/private-pay/invoices/:id. */
export interface PrivateInvoiceDetail extends PrivateInvoiceSummary {
  lines: PrivateInvoiceLineOut[];
  /** Oldest first. */
  payments: PrivatePaymentOut[];
  /** Oldest first. */
  emails: PrivateInvoiceEmailOut[];
  customer: CustomerOption & { contactName: string | null; addressLine: string | null; city: string | null; state: string | null; zip: string | null };
  /** The customer's rates, for adding a line: the one in effect on its day is used. */
  rates: CustomerRateOut[];
  /** VISIT-10: done facility sessions at this customer's facilities not billed yet. Empty once issued. */
  sessions: SessionToBill[];
  issuedBy: string | null;
  voidedOn: string | null;
  voidReason: string | null;
  today: string;
}

/** GET /api/v1/private-pay/invoices/:id/reminder: the email a reminder sends, word for word, to read first. */
export interface PrivateReminderPreview {
  to: string;
  subject: string;
  /** Its body, a paragraph each. */
  text: string[];
}

/** Finished facility sessions of one customer that are on no invoice (D-109). */
export interface UnbilledWork {
  customer: { id: string; name: string; active: boolean };
  sessionIds: string[];
  services: { service: PrivatePayService; sessions: number; minutes: number }[];
  firstDay: string;
  lastDay: string;
  /** At the customer's rate on each session's day; the unrated ones are left out. */
  amountCents: number;
  /** Sessions with no rate on their day. They can't be billed until the customer has one. */
  unrated: number;
  /** The customer's newest draft, to add them to. */
  draftId: string | null;
}

/** GET /api/v1/private-pay?view=. */
export interface PrivatePayOverview {
  view: PrivateInvoiceView;
  invoices: PrivateInvoiceSummary[];
  counts: Record<PrivateInvoiceView, number>;
  openCents: number;
  overdueCents: number;
  /** Drafts not issued yet, whatever the view. */
  drafts: number;
  /** Payments dated this month, on the agency's calendar. */
  paidThisMonth: { cents: number; payments: number };
  /** Finished work on no invoice, the most money first. */
  unbilled: UnbilledWork[];
  /** Active customers, for a new invoice. */
  customers: CustomerOption[];
  today: string;
}

/** POST /api/v1/private-pay/invoices: a new draft. */
export interface PrivateInvoiceInput {
  customerId: string;
  memo: string | null;
  /** Finished facility sessions to put on it, one line each (D-109). */
  sessionIds?: string[];
}

/** POST /api/v1/private-pay/invoices/:id/payments, and PATCH .../payments/:paymentId to correct one. */
export interface PrivatePaymentInput {
  amountCents: number;
  paidOn: string;
  note: string | null;
}

/** POST /api/v1/private-pay/invoices/:id/lines. The rate comes from the customer's rate on that day. */
export interface PrivateInvoiceLineInput {
  day: string;
  service: PrivatePayService;
  description: string;
  quantity: number;
}

/** POST /api/v1/private-pay/invoices/:id/issue. Numbers it, locks its lines, and emails it when asked. */
export interface PrivateInvoiceIssueInput {
  issuedOn: string;
  email: boolean;
}

/** POST /api/v1/private-pay/invoices/:id/void. */
export interface PrivateInvoiceVoidInput {
  reason: string;
}

// Family and facility portal (PORTAL-01 to PORTAL-05). A portal person sees
// only the clients they are a contact for, and of those only what staff
// shared: files marked for the family, and plans sent for signature or final.

/** A client as the portal names them: first name and last initial. */
export interface PortalClient {
  id: string;
  /** D-67: "Adrian Sample" for a family member or guardian; "Adrian S." for a facility contact. */
  name: string;
  /** How this person is related to the client. */
  relationship: ContactRelationship;
}

/** GET /api/v1/portal/me: who is signed in to the portal, and for whom. */
export interface PortalMe {
  name: string;
  email: string;
  /** The language their contact record gives, when it is one the portal speaks. */
  language: "en" | "es" | null;
  clients: PortalClient[];
  /** A facility contact: the home lists every resident they support. */
  facility: boolean;
  /** PORTAL-04: a course is assigned to them, so the portal shows Training. */
  training: boolean;
  /** PORTAL-04: agency staff made them a house manager, so the home shows the facility staff's training. */
  houseManager: boolean;
  /** PORTAL-03: how many plan versions wait for their signature: the count on Documents in the navigation. */
  toSign: number;
}

/** A plan version that waits for this person's signature. */
export interface PortalToSign {
  planId: string;
  title: string;
  version: number;
  client: PortalClient;
  sentOn: string;
  /** The client's BCBA, who sent it. */
  requestedBy: string | null;
  /** PORTAL-03: the day they were asked to sign by, if staff chose one. */
  signBy: string | null;
}

/** A client's next booked visit. Never what it is for. */
export interface PortalVisit {
  clientId: string;
  start: LocalTime;
  /** Who comes, by role: a job title is free text staff type and has no Spanish. */
  staff: { name: string; role: VisitRole; form: TitleForm };
  /** PORTAL-02: where the visit is: at home, in the community or at the facility. Never the address. */
  place: VisitLocation;
}

/** The role a family sees for the person who comes to a visit. */
export type VisitRole = "bcba" | "consultant" | "crisis" | "staff";

/** PORTAL-02: a visit a family sees as having happened: finished and sent on, or sent back for its note. */
export const PORTAL_PAST_VISIT_STATUSES = [...VISIT_DONE_STATUSES, "sent_back"] as const satisfies readonly VisitStatus[];

/** A visit that happened: the day, who came and how long they stayed. Never what it was for. */
export interface PortalPastVisit {
  clientId: string;
  /** The day it started, on the reader's clock. */
  day: string;
  staff: string;
  /** From check-in to check-out. */
  minutes: number;
}

/**
 * Who works with a client, as a family sees them: the client's BCBA supervisor
 * and the current team (CLIENT-05), in this order.
 */
export const PORTAL_TEAM_ROLES = ["consultant", "bcba", "supervisor", "crisis_backup"] as const;
export type PortalTeamRole = (typeof PORTAL_TEAM_ROLES)[number];

export interface PortalTeamMember {
  clientId: string;
  name: string;
  role: PortalTeamRole;
  /** How their title reads in Spanish (STAFF-01). */
  form: TitleForm;
}

/** GET /api/v1/portal/home. */
export interface PortalHome {
  me: PortalMe;
  toSign: PortalToSign[];
  nextVisits: PortalVisit[];
  /** PORTAL-02: a family's last 5 visits that happened, newest first. Empty for a facility. */
  recentVisits: PortalPastVisit[];
  /** PORTAL-02: each client's team. Empty for a facility. */
  team: PortalTeamMember[];
  /** PORTAL-04: each course assigned to them, open ones first. */
  training: PortalCourse[];
  /** Every plan in use (PLAN_IN_USE_TYPES, never a report), the most important kind first, then newest: a family's quick list, and the first per client on a facility's list. */
  plans: Array<{ clientId: string; planId: string; title: string; version: number; finalOn: string }>;
  /** PORTAL-02: a facility contact's homes, the facilities their residents live in, by name, with how many live there. Empty for a family. */
  homes: Array<{ id: string; name: string; residents: number }>;
  today: string;
  /** PORTAL-04: a house manager only; null for everyone else. */
  houseTraining: PortalHouseTraining | null;
  /** PORTAL-04: for a house manager, who is on shift now and until when; null for everyone else. */
  onShift: PortalOnShift[] | null;
}

/** done: finished. started: a lesson done. not_started: none yet. */
export const HOUSE_TRAINING_STATES = ["done", "started", "not_started"] as const;
export type HouseTrainingState = (typeof HOUSE_TRAINING_STATES)[number];

/**
 * PORTAL-04: the facility staff's training on the residents a house manager manages. A person is everyone
 * with a facility contact row for one of those residents, once, by their portal sign-in or else their email.
 */
export interface PortalOnShift {
  name: string;
  until: LocalTime;
}

/** PORTAL-04: one shift on a facility's roster. A shift past midnight ends the next day. */
export interface PortalShift {
  id: string;
  /** The worker, as the roster's people list names them. */
  personId: string;
  name: string;
  facilityId: string;
  start: LocalTime;
  end: LocalTime;
}

/**
 * PORTAL-04: GET /portal/shifts?from=YYYY-MM-DD: the Monday-to-Sunday week of a house manager's roster that holds that day.
 * With `to` as well: the days from `from` to `to`, both included, at most PORTAL_ROSTER_MAX_DAYS (a month for the
 * roster's Month and List views, one day for its Day view). `shifts` are those that overlap the days.
 */
export interface PortalRoster {
  facilities: { id: string; name: string }[];
  /** The facility staff on the residents this house manager manages, once each. */
  people: { id: string; name: string }[];
  from: string;
  days: string[];
  shifts: PortalShift[];
  onNow: PortalOnShift[];
  today: string;
}

/** PORTAL-04: the longest range GET /portal/shifts answers: six weeks, more than any month. */
export const PORTAL_ROSTER_MAX_DAYS = 42;

/** PORTAL-04: the ways the portal shows the roster, each its own address (/shifts/month, /shifts, /shifts/day, /shifts/list). */
export const PORTAL_SHIFT_VIEWS = ["month", "week", "day", "list"] as const;
export type PortalShiftView = (typeof PORTAL_SHIFT_VIEWS)[number];

/** POST /portal/shifts and PUT /portal/shifts/:id. At most 24 hours. */
export interface PortalShiftInput {
  personId: string;
  facilityId: string;
  start: LocalTime;
  end: LocalTime;
}

export interface PortalHouseTraining {
  /** Each course assigned to at least one of them: how many finished, of how many it is assigned to. */
  courses: Array<{ id: string; title: Localized; done: number; total: number }>;
  /** Names first to last. lastIn: the reader's day they last used the portal, or null when never. */
  people: Array<{ name: string; lastIn: string | null; courses: Array<{ courseId: string; state: HouseTrainingState }> }>;
}

/**
 * to_sign: waits for this person. waiting: sent, waiting for someone else. final: a plan in use (PLAN_IN_USE_TYPES).
 * report: an assessment or progress report everyone signed, shared to read; never "in use". file: a shared file.
 */
export const PORTAL_DOCUMENT_STATES = ["to_sign", "waiting", "final", "report", "file"] as const;
export type PortalDocumentState = (typeof PORTAL_DOCUMENT_STATES)[number];

/** One row of the portal's Documents page: a plan version or a shared file. */
export interface PortalDocument {
  kind: "plan" | "file";
  id: string;
  title: string;
  client: PortalClient;
  /** When it was sent, made final or shared. */
  date: string;
  state: PortalDocumentState;
  /**
   * What it is (Consent, Report ...) and its file type (the portal shows "PDF", not the size): a file's, and a
   * shared report's (REPORT_DOCUMENT_KIND; it has a PDF). The size is a file's only.
   */
  fileKind: DocumentKind | null;
  sizeBytes: number | null;
  contentType: DocumentType | null;
  /** Plans only: the version number, so two versions of one plan read apart. */
  version: number | null;
}

/** GET /api/v1/portal/documents. Newest first; things to sign at the top. */
export interface PortalDocuments {
  items: PortalDocument[];
}

/** One changed section of a plan, against the version it replaces. */
export interface PortalPlanChange {
  key: string;
  title: string;
  added: string[];
  removed: string[];
}

/** GET /api/v1/portal/plans/:id: a plan version as the family reads it. */
export interface PortalPlan {
  id: string;
  title: string;
  version: number;
  /** A report kind (PLAN_REPORT_KIND) is shared to read once signed, never "in use". */
  type: PlanType;
  status: "signing" | "final";
  client: PortalClient;
  bcba: string | null;
  sentOn: string | null;
  finalOn: string | null;
  /** PORTAL-03: while it waits for signatures, the day staff asked them to sign by. */
  signBy: string | null;
  sections: PlanSectionTemplate[];
  content: PlanContent;
  /**
   * The version this one replaces and the sections that changed: list items added
   * and taken out, by their words. Both empty means only the wording changed.
   * Null for a first version.
   */
  changes: { version: number; sections: PortalPlanChange[] } | null;
  signers: Array<{ name: string; role: SignerRole; signedOn: string | null; you: boolean }>;
  /** The signature this person owes on it, while the plan waits for it. */
  mySigner: { id: string; name: string } | null;
  /** PORTAL-03: the change this person asked for and staff have not answered yet. */
  myChange: { note: string; askedOn: string } | null;
}

/** POST /api/v1/portal/plans/:id/change (PORTAL-03): ask for a change instead of signing. */
export interface PortalChangeInput {
  note: string;
}

/** POST /api/v1/portal/plans/:id/sign. */
export interface PortalSignInput {
  signerId: string;
  /** Their full name, typed. */
  name: string;
  /**
   * The signature as drawn: SVG path data in a 300 × 120 box. Null when they
   * chose "Type instead": the typed name is then the signature (PORTAL-03).
   */
  signature: string | null;
  /** They ticked "I have read the plan". */
  agreed: boolean;
}

// ---------------------------------------------------------------------------
// Training courses (PORTAL-04, LMS-01, LMS-02, LMS-04)
// ---------------------------------------------------------------------------

/** Words a course carries: English always, Spanish where the agency has it. */
export interface Localized {
  en: string;
  es?: string;
}

/** A video, a PDF, or a page written on the screen (LMS-05). */
export const LESSON_KINDS = ["video", "page", "document"] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];

/** The languages a lesson's captions come in. */
export const CAPTION_LANGUAGES = ["en", "es"] as const;
export type CaptionLanguage = (typeof CAPTION_LANGUAGES)[number];

/** One question after a lesson. `answer` is the index of the right choice; the portal never receives it. */
export interface QuizQuestion {
  question: Localized;
  choices: Localized[];
  answer: number;
}

export interface CourseLessonInfo {
  id: string;
  position: number;
  kind: LessonKind;
  title: Localized;
  minutes: number | null;
  questions: number;
  captions: CaptionLanguage[];
}

/** Who a course is assigned to: a client's contact, who takes it in the family portal, or a staff member, who takes it in the staff app. */
export type CoursePerson =
  | { kind: "contact"; id: string; name: string; relationship: ContactRelationship }
  | { kind: "staff"; id: string; name: string; title: string | null };

/** One person a course is assigned to. */
export interface CourseEnrollment {
  id: string;
  person: CoursePerson;
  /** The contact's client. Null for a staff member. */
  client: { id: string; name: string } | null;
  assignedOn: string;
  assignedBy: string | null;
  /** Lessons done, of the course's lessons. */
  done: number;
  completedOn: string | null;
}

/** A contact who can be given the course: they have the family portal and it is not already theirs. */
export interface CourseAssignee {
  contactId: string;
  name: string;
  relationship: ContactRelationship;
  client: { id: string; name: string };
}

/** A staff member who can be given the course: active, and it is not already theirs. */
export interface StaffAssignee {
  staffId: string;
  name: string;
  title: string | null;
}

/** GET /api/v1/courses/:id. */
export interface CourseDetail {
  id: string;
  title: Localized;
  summary: Localized | null;
  status: CourseStatus;
  /** Made by Tendline and kept up to date by it: the agency gives it, and cannot change it (LMS-10). */
  byTendline: boolean;
  /** This person may build courses, so the page offers Edit course and More. */
  canBuild: boolean;
  /** A course never published has no live lessons yet: its page is the builder. */
  published: boolean;
  /** Saved changes nobody sees yet (LMS-08): when, and by whom. Only for someone who may build courses. */
  waiting: { on: string; by: string | null } | null;
  lessons: CourseLessonInfo[];
  enrollments: CourseEnrollment[];
  assignable: CourseAssignee[];
  /** Empty unless this person may give courses to staff (the office: no limited client scope). */
  assignableStaff: StaffAssignee[];
}

/** POST /api/v1/courses/:id/enrollments: to a contact, or to a staff member. */
export type AssignCourseInput = { contactId: string } | { staffId: string };

export const LESSON_STATES = ["done", "open", "locked"] as const;
export type LessonState = (typeof LESSON_STATES)[number];

/** A lesson as the portal shows it: the questions without their answers. */
export interface PortalLesson {
  id: string;
  position: number;
  kind: LessonKind;
  title: Localized;
  summary: Localized | null;
  minutes: number | null;
  captions: CaptionLanguage[];
  /** A written page's words and pictures, by language; null for a video or a PDF. */
  body: LessonBody | null;
  questions: Array<{ question: Localized; choices: Localized[] }>;
  /** Lessons open in order: the first not done is open, the rest wait. */
  state: LessonState;
  doneOn: string | null;
}

/** One course assigned to this person. */
export interface PortalCourse {
  enrollmentId: string;
  title: Localized;
  summary: Localized | null;
  /** The client the course is about. Null for a staff member's own course. */
  client: PortalClient | null;
  assignedOn: string;
  lessons: PortalLesson[];
  done: number;
  completedOn: string | null;
}

/** GET /api/v1/me/training: a staff member's own courses. Open courses first, then finished ones. */
export interface MyTraining {
  items: PortalCourse[];
  /** The agency's day, for dates that leave out this year. */
  today: string;
}

/** GET /api/v1/portal/training: the person's own courses, the same shape as a staff member's. */
export interface PortalTraining extends MyTraining {
  /** PORTAL-04: a house manager's staff and their courses, as on Home; null for everyone else. */
  staff: PortalHouseTraining | null;
}

/** POST /api/v1/portal/training/:enrollmentId/lessons/:lessonId/done. One answer per question, in order. */
export interface PortalLessonDoneInput {
  answers: number[];
}

/** The lesson is done when every answer is right; otherwise `wrong` lists the questions to try again. */
export interface PortalLessonResult {
  passed: boolean;
  wrong: number[];
  course: PortalCourse;
}

// Operator console (TEN-06 to TEN-11, D-32). WizeWorks staff who run the
// platform. Nothing here carries client data: agencies, addresses, settings
// and counts only.

export const OPERATOR_ROLES = ["platform_admin", "platform_support"] as const;
export type OperatorRole = (typeof OPERATOR_ROLES)[number];
export const TENANT_STATUSES = ["onboarding", "active", "suspended", "closed"] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];
/**
 * TEN-08: what an operator switches on or off for one agency. The add-ons and
 * Phase 4 features start off. The facility portal (PORTAL-01, PORTAL-04)
 * starts on: group homes and day programs signed in before it had a switch.
 */
export const TENANT_FLAGS = ["ai_pack", "phone_integration", "payroll_direct", "nfc_cards", "facility_portal", "calendar_sync"] as const;
export type TenantFlag = (typeof TENANT_FLAGS)[number];
/** Each switch when no operator has set it for the agency. */
/** TEN-08: switches for something not built yet. They stay off: the console shows them disabled, and the API refuses to turn one on. */
export const TENANT_FLAGS_NOT_BUILT: readonly TenantFlag[] = ["nfc_cards"];
export const TENANT_FLAG_DEFAULTS: Record<TenantFlag, boolean> = { ai_pack: false, phone_integration: false, payroll_direct: false, nfc_cards: false, facility_portal: true, calendar_sync: false };
/** GET /api/v1/ai/status: whether this agency has the AI pack and a model to run it. */
export interface AiStatus {
  available: boolean;
}

/** CLIENT-08: limits on an AI note check's answer. Longer answers are cut. */
export const NOTE_CHECK_LIMITS = { findings: 8, issue: 240 } as const;

/** CLIENT-08: one documentation gap the AI note check found. A suggestion for the reviewer, never a decision. */
export interface NoteCheckFinding {
  /** The template field it is about, or null for the note as a whole. */
  field: string | null;
  issue: string;
}

/** POST /api/v1/visits/:id/note/check (CLIENT-08, AI pack). */
export interface NoteCheck {
  findings: NoteCheckFinding[];
}

/**
 * POST /api/v1/ai/referral-extract (REF-08, AI pack): what the AI read from a
 * referral PDF, to fill the Add referral form. Staff check every field before
 * they save; nothing is saved here and the PDF is not kept. Null where the PDF
 * did not say, or said it in a form the field cannot take.
 */
export interface ReferralDraft {
  firstName: string | null;
  lastName: string | null;
  /** YYYY-MM-DD. */
  dob: string | null;
  /** 7 digits. */
  uci: string | null;
  language: Language | null;
  service: ClientService | null;
  reason: string | null;
  behaviors: string | null;
  diagnosis: string | null;
  school: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  coordinatorName: string | null;
  coordinatorPhone: string | null;
  coordinatorEmail: string | null;
}

/** VISIT-13 (AI pack): one dictation, at most 5 minutes and 25 MB, in a type phones record. */
export const VOICE_NOTE_LIMITS = { seconds: 300, bytes: 25 * 1024 * 1024 } as const;
export const VOICE_NOTE_TYPES = ["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/x-m4a", "audio/aac"] as const;

/**
 * POST /api/v1/visits/:id/note/voice (VISIT-13, AI pack): the note after a
 * dictation filled its empty fields. The note is marked AI drafted; the
 * consultant reads each answer and submits the note when it is done.
 */
export interface VoiceNoteResult {
  page: IndividualNotePage;
  /** The field keys the dictation filled. */
  filled: string[];
}

/** Whether a switch is on for an agency, from its stored flags. */
export const tenantFlagOn = (flags: Readonly<Record<string, unknown>>, flag: TenantFlag): boolean => {
  const set = flags[flag];
  return typeof set === "boolean" ? set : TENANT_FLAG_DEFAULTS[flag];
};
export const OPERATOR_REQUEST_KINDS = ["suspend", "resume", "break_glass"] as const;
export type OperatorRequestKind = (typeof OPERATOR_REQUEST_KINDS)[number];
export const BREAK_GLASS_ACCESS = ["read", "write"] as const;
export type BreakGlassAccess = (typeof BREAK_GLASS_ACCESS)[number];
/** TEN-10: the lengths an operator may ask for; never more than a day. */
export const BREAK_GLASS_HOURS = [1, 4, 24] as const;
/** A reason long enough to mean something in the agency's audit log. */
export const OPERATOR_REASON_MIN = 10;
/** TEN-10: a request nobody answers ends by itself this many hours after it was asked (0106). */
export const OPERATOR_REQUEST_WAIT_HOURS = 24;
/** How many months back the usage page goes. */
export const USAGE_MONTHS = 12;
/**
 * TEN-07: short names no agency may take. An agency's website is
 * `<slug>.tendline.app` (and `<slug>.dev.tendline.app`), so these would land on
 * an address Tendline itself uses: its own website and its www alias (MKT-01),
 * the console, the edge name agency domains point at, and the nonprod sites
 * `dev.` and `staging.tendline.app` as seen from production. The app
 * prefixes are kept too, so `app.app.tendline.app` never happens.
 */
export const RESERVED_TENANT_SLUGS = [
  "www", "console", "edge", "dev", "staging", "prod",
  "app", "field", "portal", "api", "mail", "status",
] as const;
export const isReservedSlug = (slug: string): boolean => (RESERVED_TENANT_SLUGS as readonly string[]).includes(slug.toLowerCase());
/** TEN-07: the longest short name. */
export const TENANT_SLUG_MAX = 31;
/**
 * TEN-07: a short name to offer for an agency's name, so the operator does not
 * type it: "Sierra Foothill Behavior Partners" gives "sierra-foothill-behavior".
 * Accents are dropped, anything else becomes a dash, and a name longer than 31
 * is cut at the last whole word. Empty when nothing usable is left.
 */
export function suggestTenantSlug(name: string): string {
  const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").split(/[^a-z0-9]+/).filter(Boolean);
  let slug = "";
  for (const w of words) {
    const next = slug ? `${slug}-${w}` : w;
    if (next.length > TENANT_SLUG_MAX) break;
    slug = next;
  }
  if (!slug && words[0]) slug = words[0].slice(0, TENANT_SLUG_MAX);
  return slug.length >= 2 && !isReservedSlug(slug) ? slug : "";
}

/**
 * MKT-07: an agency asks for a walkthrough on Tendline's own website. Contact
 * details only, never client data. The longest each answer may be.
 */
export const WALKTHROUGH_MAX = { name: 120, email: 200, phone: 40, agency: 160, message: 2000 } as const;

/** POST /api/v1/walkthrough-requests: what the website sends. */
export interface WalkthroughAsk {
  /** A UUID the form makes once when it opens. Sent again, it is the same request: saved and emailed once. */
  key?: string | null;
  name: string;
  email: string;
  agency: string;
  phone?: string | null;
  message?: string | null;
}

/** One request in GET /api/v1/platform/walkthroughs. Moments are ISO 8601. */
export interface WalkthroughRequest {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  agency: string;
  message: string | null;
  receivedAt: string;
  /** Null until an operator marks it answered. */
  answered: { at: string; by: string } | null;
}

/** GET /api/v1/platform/walkthroughs: newest first, the last 200. */
export interface WalkthroughList {
  items: WalkthroughRequest[];
  /** How many are not answered yet. */
  waiting: number;
}

/** GET /api/v1/platform/me */
export interface Operator {
  id: string;
  name: string;
  email: string;
  roles: OperatorRole[];
}

export interface TenantRef {
  id: string;
  slug: string;
  name: string;
}

/** One agency in GET /api/v1/platform/tenants. Moments are ISO 8601. */
export interface TenantRow extends TenantRef {
  status: TenantStatus;
  placement: "shared" | "dedicated";
  /** The staff app's main address, else any address. */
  host: string | null;
  /** Its other addresses, after the main one. */
  otherHosts: string[];
  /** TEN-02: one of its addresses is the agency's own domain, not a name under Tendline's. */
  customDomain: boolean;
  /** TEN-07: when it went live from setting up (0085). Null when it went live before that was kept, or has not yet. */
  wentLiveAt: string | null;
  activeStaff: number;
  activeClients: number;
  /** The last time anyone in the agency was signed in. */
  lastActivity: string | null;
}

export interface TenantList {
  items: TenantRow[];
  live: number;
  settingUp: number;
  /** People signed in to any agency in the last 7 days. */
  activeStaff7d: number;
}

/** TEN-06: the console shows the same setup steps as the agency's own Settings: Domains. */
export type TenantDomainRow = DomainSetupRow;

/** withdrawn: the asker took it back. expired: nobody answered within OPERATOR_REQUEST_WAIT_HOURS. */
/** D-161: what an agency's settled requests sort by. */
export const OPERATOR_REQUEST_SORTS = ["asked", "kind", "by", "state"] as const;
export type OperatorRequestSort = (typeof OPERATOR_REQUEST_SORTS)[number];
export type OperatorRequestState = "waiting" | "approved" | "declined" | "withdrawn" | "expired" | "running" | "ended";

export interface OperatorRequest {
  id: string;
  tenant: TenantRef;
  kind: OperatorRequestKind;
  reason: string;
  ticket: string | null;
  access: BreakGlassAccess | null;
  hours: number | null;
  requestedBy: { id: string; name: string };
  requestedAt: string;
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  endsAt: string | null;
  endedAt: string | null;
  state: OperatorRequestState;
}

/** GET /api/v1/platform/tenants/:id */
export interface TenantDetail extends TenantRow {
  plan: string | null;
  /** TEN-09: the dedicated database's short name; null in the shared database. */
  databaseRef: string | null;
  /** TEN-09: when a move started; null when none is running. Changes are paused while it runs. */
  movingSince: string | null;
  defaultLanguage: "en" | "es";
  timeZone: string;
  createdAt: string;
  flags: Record<TenantFlag, boolean>;
  /** TEN-08: add-ons this server has no provider for. Switched on, they change nothing until one is set up. */
  noProvider: TenantFlag[];
  domains: TenantDomainRow[];
  branding: { displayName: string; shortName: string | null; primary: string | null; mark: string | null };
  /** Active staff with the Owner role. Going live needs one. */
  owners: number;
  /** Suspend and resume requests, newest first. */
  requests: OperatorRequest[];
}

/** POST /api/v1/platform/tenants */
export interface NewTenantInput {
  slug: string;
  name: string;
  defaultLanguage: "en" | "es";
  timeZone: string;
}

/** PATCH /api/v1/platform/tenants/:id */
export interface TenantPatch {
  name?: string;
  plan?: string | null;
  status?: "onboarding" | "active";
  flags?: Partial<Record<TenantFlag, boolean>>;
}

/** POST /api/v1/platform/tenants/:id/domains */
export interface DomainInput {
  host: string;
  kind: DomainKind;
}

/** POST /api/v1/platform/tenants/:id/owner: the agency's first Owner, invited by email. */
export interface OwnerInviteInput {
  name: string;
  email: string;
}

/** POST /api/v1/platform/requests */
export interface OperatorRequestInput {
  tenantId: string;
  kind: OperatorRequestKind;
  reason: string;
  ticket?: string | null;
  access?: BreakGlassAccess;
  hours?: number;
}

export interface UsageRow {
  tenant: TenantRef;
  /** People signed in during the month. */
  activeStaff: number;
  visits: number;
  notesSigned: number;
  /**
   * Stored bytes: now for the current month, the size recorded at the end of a
   * past month (0105). Null when a past month has no record. 0 for an agency
   * added after the month.
   */
  fileBytes: number | null;
  /** Road-distance lookups: one per trip. */
  routeLookups: number;
  /** Text messages sent (PLAT-10): each one costs money. */
  textsSent: number;
}

/** GET /api/v1/platform/usage?month=YYYY-MM (TEN-11) */
export interface UsagePage {
  month: string;
  months: string[];
  /** True for the month under way: Files stored is what each agency keeps today, not a month-end record. */
  filesToday: boolean;
  items: UsageRow[];
  /** Files stored is null when any agency's is: a total that leaves one out would read as complete. */
  totals: Omit<UsageRow, "tenant">;
}
/** TEN-11: the Usage page's counts, in the order of its columns and of the CSV's. */
export const USAGE_COUNTS = ["activeStaff", "visits", "notesSigned", "fileBytes", "routeLookups", "textsSent"] as const satisfies readonly (keyof Omit<UsageRow, "tenant">)[];

/** TEN-11: the worker runs every few minutes; this long without a pass shows as a warning. */
export const WORKER_LATE_MINUTES = 120;
/** TEN-11: a backup restore test is due each quarter (Operations). */
export const RESTORE_TEST_EVERY_DAYS = 92;
/** How far back a restore test may be dated when it is logged. */
export const RESTORE_TEST_BACKDATE_DAYS = 30;

/** One logged backup restore test. */
export interface RestoreTest {
  /** YYYY-MM-DD */
  testedOn: string;
  passed: boolean;
  note: string;
  /** The operator who logged it. */
  by: string;
}

/** GET /api/v1/platform/health (TEN-11). No agency data. */
export interface PlatformHealth {
  /** When the worker last finished a pass (ISO), or null if it never has. */
  workerFinishedAt: string | null;
  workerLate: boolean;
  lastRestoreTest: RestoreTest | null;
  /** No test yet, the last one failed, or it is older than RESTORE_TEST_EVERY_DAYS. */
  restoreTestDue: boolean;
}

/** POST /api/v1/platform/restore-tests */
export interface RestoreTestInput {
  testedOn: string;
  passed: boolean;
  note: string;
}

/** GET /api/v1/platform/break-glass */
export interface BreakGlassPage {
  tenants: TenantRef[];
  /** TEN-10: the active platform admins who can approve this operator's request: never the operator asking. */
  approvers: { id: string; name: string }[];
  /** Every request waiting for a second operator (suspend and resume too), and support access running now. */
  open: OperatorRequest[];
  /** Support access ended, declined, withdrawn or expired in the last 30 days. */
  recent: OperatorRequest[];
}

/**
 * TEN-06, TEN-10: what an operator changed through the console (0066). One
 * row per change; never client data. What an operator does inside an agency
 * under support access is in that agency's own audit log instead (PLAT-03).
 */
export const OPERATOR_EVENT_ACTIONS = [
  "tenant_created", "tenant_renamed", "plan_changed", "flag_changed", "went_live",
  "domain_added", "domain_verified", "domain_checked", "domain_steps_sent", "domain_made_main", "domain_removed",
  "owner_invited",
  "request_made", "request_approved", "request_declined", "request_withdrawn", "request_expired", "access_ended",
  "restore_test_logged", "walkthrough_answered",
  "usage_downloaded", "release_notes_sent",
  "course_published", "course_sent", "course_taken_back", "course_retired", "course_restored", "course_edited",
  "signed_in", "sign_in_failed", "signed_out", "support_opened", "two_step_changed", "password_set",
] as const;
export type OperatorEventAction = (typeof OPERATOR_EVENT_ACTIONS)[number];
/** D-159: what the operator audit log can be sorted by. It starts with the newest. */
export const OPERATOR_EVENT_SORTS = ["when", "operator", "action", "tenant"] as const;
export type OperatorEventSort = (typeof OPERATOR_EVENT_SORTS)[number];
export const OPERATOR_EVENT_SORT_START = "-when";
/** The console audit log's filters in the address, as GET /platform/audit takes them (C10). */
export const OPERATOR_EVENT_QUERY = ["tenant", "action", "operator", "sort", "size", "page"] as const;
export type OperatorEventQuery = Partial<Record<(typeof OPERATOR_EVENT_QUERY)[number], string>>;

/** What a change was. Only the keys its action uses are set. */
export interface OperatorEventDetail {
  /** tenant_renamed, plan_changed: the value before and after. A plan may be cleared (null). */
  from?: string | null;
  to?: string | null;
  /** flag_changed */
  flag?: TenantFlag;
  on?: boolean;
  /** domain_*: the address and which app it opens. */
  host?: string;
  domainKind?: DomainKind;
  /** domain_checked: where the address stood after the check. */
  state?: DomainState;
  /** request_*, access_ended: which request, and what it asked for. */
  requestId?: string;
  requestKind?: OperatorRequestKind;
  access?: BreakGlassAccess;
  hours?: number;
  ticket?: string;
  /** signed_out: for being idle. two_step_changed: what changed. */
  idle?: boolean;
  twoStep?: TwoStepChange;
  /** restore_test_logged */
  testedOn?: string;
  passed?: boolean;
  /** course_*: the course's English name, how many agencies have it, and how many people got it by themselves. */
  course?: string;
  /** course_edited: which course, so work on it is one row in ten minutes. */
  courseId?: string;
  agencies?: number;
  people?: number;
  /** usage_downloaded: the month, YYYY-MM. */
  month?: string;
  /** release_notes_sent: the release, such as 0.2.0. The address is under email. */
  version?: string;
  /** owner_invited: who was invited. Operator-side contact data, never a client's. */
  name?: string;
  email?: string;
  /** tenant_created: the addresses made with the agency. went_live: the connected addresses it went live on. */
  hosts?: string[];
  /** walkthrough_answered: the agency that asked, as it wrote its name on the form. */
  agency?: string;
}

/** One row of GET /api/v1/platform/audit. `at` is ISO 8601. */
export interface OperatorEvent {
  id: string;
  at: string;
  operator: { id: string; name: string };
  action: OperatorEventAction;
  /** Null for a change to the platform itself (a restore test, a walkthrough request). */
  tenant: TenantRef | null;
  detail: OperatorEventDetail;
}

/** GET /api/v1/platform/audit?tenant=&action=&operator=&sort=&size=&page= : newest first, 10 a page, unless asked. The filters combine. */
export interface OperatorEventPage {
  items: OperatorEvent[];
  /** 1-based. */
  page: number;
  pageSize: number;
  /** Rows in the log, with the filter. */
  total: number;
  /** The agency filtered on, or null for all. */
  tenantId: string | null;
  /** The kind of change filtered on, or null for all. */
  action: OperatorEventAction | null;
  /** The operator filtered on, or null for all. */
  operatorId: string | null;
  /** Every agency, to filter by. */
  tenants: TenantRef[];
  /** Every operator who appears in the log, by name, to filter by. */
  operators: { id: string; name: string }[];
}
/** TEN-07: the clocks a new agency can start on. Any IANA zone is accepted by the API; these are the ones offered. */
export const AGENCY_TIME_ZONES = ["America/Los_Angeles", "America/Denver", "America/Phoenix", "America/Chicago", "America/New_York", "America/Anchorage", "Pacific/Honolulu"] as const;
export type AgencyTimeZone = (typeof AGENCY_TIME_ZONES)[number];

/**
 * CONTENT-01: an announcement ends on a date; a library article stays.
 * Either can be pinned and can ask people to confirm they read it.
 */
export const CONTENT_KINDS = ["announcement", "article"] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

/** CONTENT-06: every item is written in English, and in Spanish where the author wrote it. */
export const CONTENT_LANGUAGES = ["en", "es"] as const;
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number];

/** CONTENT-02: who an item goes to. Staff roles, the portal's families and facility contacts, and the public website. */
export const CONTENT_AUDIENCES = ["owner", "operations", "billing", "bcba", "consultant", "crisis", "family", "facility", "public"] as const;
export type ContentAudience = (typeof CONTENT_AUDIENCES)[number];
/** CONTENT-01 (D-131): the audiences the office filters the News and library list by, in the order of its Who sees it filter. */
export const CONTENT_FILTER_AUDIENCES: readonly ContentAudience[] = ["consultant", "bcba", "crisis", "family", "facility", "public"];
/** The audiences who read in the portal. */
export const PORTAL_AUDIENCES: readonly ContentAudience[] = ["family", "facility"];
/** The audiences who read in the staff and consultant apps: every staff role. */
export const CONTENT_STAFF_AUDIENCES: readonly ContentAudience[] = ["owner", "operations", "billing", "bcba", "consultant", "crisis"];
/** The audiences outside the office: the portal's readers and the public website. */
export const CONTENT_OUTSIDE_AUDIENCES: readonly ContentAudience[] = ["family", "facility", "public"];

/**
 * CONTENT-05: the blocks an item is written in. No HTML is stored; text may hold **bold**.
 * An image or a file is uploaded to the item first (ContentMedia), and the block names it.
 */
export const CONTENT_BLOCK_KINDS = ["heading", "text", "list", "link", "image", "file"] as const;
export type ContentBlockKind = (typeof CONTENT_BLOCK_KINDS)[number];
export type ContentBlock =
  | { kind: "heading"; text: string }
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "link"; text: string; href: string }
  /** The picture's size is the stored one, filled in by the API, so a page keeps its place while it loads. */
  | { kind: "image"; mediaId: string; alt: string; width: number; height: number }
  /** text: the link's words. name and bytes are the stored file's, filled in by the API. */
  | { kind: "file"; mediaId: string; text: string; name: string; bytes: number };
export const CONTENT_LIMITS = { title: 160, text: 4000, blocks: 60, listItems: 30, regions: 20, alt: 200 } as const;

/** CONTENT-05: what can be uploaded to an item. A picture is kept as WebP at most imageWidth wide; a file is a PDF. */
export const CONTENT_MEDIA_KINDS = ["image", "file"] as const;
export type ContentMediaKind = (typeof CONTENT_MEDIA_KINDS)[number];
export const CONTENT_MEDIA_LIMITS = { imageBytes: 8 * 1024 * 1024, fileBytes: 20 * 1024 * 1024, imageWidth: 1600, name: 120 } as const;

/** POST /api/v1/content/{id}/media: an uploaded picture or file, to put in a block. */
export interface ContentMedia {
  id: string;
  kind: ContentMediaKind;
  /** picture.webp or document.pdf: the uploaded name is not kept, as it could name a client. */
  name: string;
  contentType: string;
  bytes: number;
  /** A picture's size as kept; null for a file. */
  width: number | null;
  height: number | null;
}

/** Where an item is: a draft, waiting for its time, live, past its end date, or taken down. */
export const CONTENT_STATUSES = ["draft", "scheduled", "live", "ended", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** The News and library list's tabs. Drafts show to the people who publish. */
export const CONTENT_VIEWS = ["all", "announcement", "article", "draft"] as const;
export type ContentView = (typeof CONTENT_VIEWS)[number];
export const CONTENT_QUERY = ["view", "audience"] as const;

/** CONTENT-03: Today shows at most this many items. */
export const CONTENT_TODAY_MAX = 2;

/** One item in the News and library list, in the reader's language. */
export interface ContentRow {
  id: string;
  kind: ContentKind;
  title: string;
  audience: ContentAudience[];
  regions: string[];
  status: ContentStatus;
  pinned: boolean;
  requireConfirm: boolean;
  /** When it went or goes live; null for a draft. */
  publishAt: LocalTime | null;
  /** An announcement's last day. */
  endsOn: string | null;
  /** The version people see; null for a draft. */
  liveVersion: number | null;
  /** The live version has Spanish. */
  spanish: boolean;
  /** For a required item, how many confirmed the live version and how many it went to. Null to people who don't publish. */
  confirmed: number | null;
  sentTo: number | null;
  /** The reader's own state: not opened yet, confirmed, and changed since they last read it. */
  unread: boolean;
  confirmedByMe: boolean;
  updated: boolean;
}

/** GET /api/v1/content */
export interface ContentList {
  /** CONTENT-08: the reader may write and publish. They then see every item; others see what is addressed to them. */
  canPublish: boolean;
  counts: Record<ContentView, number>;
  items: ContentRow[];
}

/** GET /api/v1/content/{id}: one item to read. Opening it records the version read. */
export interface ContentDetail {
  id: string;
  kind: ContentKind;
  /** The language shown. */
  lang: ContentLanguage;
  /** CONTENT-06: the reader's language is missing, so the other is shown. */
  fallback: boolean;
  hasSpanish: boolean;
  title: string;
  body: ContentBlock[];
  audience: ContentAudience[];
  regions: string[];
  pinned: boolean;
  requireConfirm: boolean;
  status: ContentStatus;
  publishAt: LocalTime | null;
  endsOn: string | null;
  liveVersion: number | null;
  /** The day the version shown was saved. */
  versionOn: string | null;
  /** Who wrote it, by role: "owner", "operations", "bcba". */
  authorRole: StaffRole | null;
  canEdit: boolean;
  /** The item is sent to the reader's role and region, so a confirmation is theirs to give. */
  addressedToMe: boolean;
  /** The reader's confirmation, and whether it was of an older version. */
  confirmedAt: LocalTime | null;
  confirmedVersion: number | null;
  /** CONTENT-04: for those who edit a published item, how many staff it went to, and how many confirmed the live version (null when it asks no one). */
  sentTo: number | null;
  confirmed: number | null;
  /** The item changed since the reader last opened it. */
  updated: boolean;
  /** CONTENT-01: up to 3 other live items of the same kind the reader can open, those sent to the same people first, then the newest. */
  related: ContentRelated[];
}

/** An item to read next, in the reader's language where it has one. */
export interface ContentRelated {
  id: string;
  title: string;
  publishAt: LocalTime | null;
}

/** GET /api/v1/content/{id}/edit: the latest saved words in both languages, for the editor. */
export interface ContentDraft {
  id: string;
  kind: ContentKind;
  audience: ContentAudience[];
  regions: string[];
  pinned: boolean;
  requireConfirm: boolean;
  endsOn: string | null;
  title: { en: string; es: string | null };
  body: { en: ContentBlock[]; es: ContentBlock[] | null };
  version: number;
  liveVersion: number | null;
  status: ContentStatus;
  publishAt: LocalTime | null;
  /** Every saved version, newest first. */
  versions: { version: number; at: LocalTime; by: string | null }[];
  /** The latest version is newer than the one people see. */
  unpublished: boolean;
  remindedAt: LocalTime | null;
}

/** POST /api/v1/content and PUT /api/v1/content/{id}: every save adds a version when the words changed. */
export interface ContentInput {
  kind: ContentKind;
  audience: ContentAudience[];
  regions: string[];
  pinned: boolean;
  requireConfirm: boolean;
  /** An announcement's last day. */
  endsOn: string | null;
  title: { en: string; es: string | null };
  body: { en: ContentBlock[]; es: ContentBlock[] | null };
}

/** CONTENT-07: text that looks like a client's name or ID. A warning only; the author decides. */
export interface ContentWarning {
  kind: "name" | "id";
  text: string;
}

/** What a save returns. */
export interface ContentSaved {
  id: string;
  version: number;
  warnings: ContentWarning[];
}

/** POST /api/v1/content/{id}/publish: now, or at a time on the reader's clock. */
export interface ContentPublishInput {
  at: LocalTime | null;
}

/** GET /api/v1/content/reach?audience=&regions=: how many staff an audience reaches, and the regions to narrow it to. */
export interface ContentReach {
  staff: number;
  regions: string[];
}

/** One person on the confirmations list. */
export interface ContentConfirmation {
  id: string;
  name: string;
  roles: StaffRole[];
  region: string | null;
  spanish: boolean;
  /** When they confirmed the live version. */
  confirmedAt: LocalTime | null;
  /** When they first opened it, if they have not confirmed. */
  openedAt: LocalTime | null;
}

export const CONTENT_CONFIRM_VIEWS = ["all", "not_yet", "confirmed"] as const;
export type ContentConfirmView = (typeof CONTENT_CONFIRM_VIEWS)[number];

/** GET /api/v1/content/{id}/confirmations?view=&region= (CONTENT-04) */
export interface ContentConfirmations {
  id: string;
  title: string;
  liveVersion: number;
  versionOn: string;
  sentTo: number;
  confirmed: number;
  opened: number;
  notOpened: number;
  counts: Record<ContentConfirmView, number>;
  regions: string[];
  remindedAt: LocalTime | null;
  people: ContentConfirmation[];
  /**
   * CONTENT-04: family members and facility contacts, of clients the reader may see, who confirmed the live
   * version in the portal. Null when the item does not ask families or facilities for a confirmation.
   */
  families: number | null;
}

/** A card on Today (CONTENT-03, CONTENT-04): what is new, changed or waiting for a confirmation. */
export interface ContentCard {
  id: string;
  kind: ContentKind;
  title: string;
  /** The first lines of text, without marks. */
  summary: string;
  requireConfirm: boolean;
  pinned: boolean;
  /** An article that changed since the reader read it. */
  updated: boolean;
  publishedOn: string;
}

/** GET /api/v1/me/content: the cards for Today, and how many more items are unread. */
export interface ContentToday {
  cards: ContentCard[];
  more: number;
}

/** CONTENT-04: who asks for a confirmation, as "Asked by Renata Alvarez, BCBA". title: the staff member's job title. */
export interface ContentAsker {
  name: string;
  title: string;
}

/** One item in the portal or on the website (CONTENT-02, CONTENT-08). */
export interface ContentSummary {
  id: string;
  kind: ContentKind;
  title: string;
  summary: string;
  /** CONTENT-02: minutes to read the words, at least 1. */
  readMinutes: number;
  publishedOn: string;
  fallback: boolean;
  /** CONTENT-04, portal only: the item asks this person to confirm its live version, and they have not. */
  toConfirm?: boolean;
  /** CONTENT-04, portal only: on an item that asks for a confirmation, the staff member who published it. */
  askedBy?: ContentAsker | null;
}

/** GET /api/v1/portal/content and GET /api/v1/public/resources */
export interface ContentShelf {
  items: ContentSummary[];
}

/** GET /api/v1/portal/content/{id} and GET /api/v1/public/resources/{id} */
export interface ContentPage {
  id: string;
  kind: ContentKind;
  lang: ContentLanguage;
  fallback: boolean;
  title: string;
  body: ContentBlock[];
  /** CONTENT-02: minutes to read the words, at least 1. */
  readMinutes: number;
  publishedOn: string;
  endsOn: string | null;
  /**
   * CONTENT-04, portal only: present when the item asks for a confirmation. confirmedOn: the day this
   * person confirmed the live version, or null. again: they confirmed an earlier version, so it changed since.
   */
  confirm?: { confirmedOn: string | null; again: boolean; askedBy: ContentAsker | null };
}

/** POST /api/v1/portal/content/{id}/confirm (CONTENT-04): the family member or facility contact confirms the live version. */
export interface PortalContentConfirmed {
  confirmedOn: string;
}

// ---------------------------------------------------------------------------
// Release notes (REL-17, REL-18, D-115): what changed in each release, kept
// beside the code in @tendline/releases. A note never names an agency, a
// person or a security problem (REL-11).

/** internal: only operators see it, in the console. */
export const RELEASE_NOTE_KINDS = ["new", "changed", "fixed", "internal"] as const;
export type ReleaseNoteKind = (typeof RELEASE_NOTE_KINDS)[number];

/** The apps a note can be about. The portal has no What's new page: the office reads its notes. */
export const RELEASE_APPS = ["staff", "field", "portal", "console"] as const;
export type ReleaseApp = (typeof RELEASE_APPS)[number];

/** The apps with a What's new page of their own. */
export const WHATS_NEW_APPS = ["staff", "field"] as const;
export type WhatsNewApp = (typeof WHATS_NEW_APPS)[number];

/** The page a note opens, by app. A place missing from an app has no link there. */
export const RELEASE_PLACES = {
  authorizations: { staff: "/authorizations" },
  billing: { staff: "/billing" },
  clients: { staff: "/individuals", field: "/individuals" },
  communityPartners: { staff: "/community-partners", field: "/community-partners" },
  conversations: { staff: "/conversations", field: "/conversations" },
  crisis: { staff: "/crisis", field: "/crisis" },
  customers: { staff: "/billing/private-pay/customers" },
  incidents: { staff: "/incidents", field: "/incidents" },
  individualNotes: { staff: "/notes", field: "/notes" },
  payroll: { staff: "/billing/payroll" },
  privatePay: { staff: "/billing/private-pay" },
  referrals: { staff: "/referrals" },
  regionalCenters: { staff: "/regional-centers", field: "/regional-centers" },
  reports: { staff: "/reports" },
  // The key is the old name, kept for the release notes that use it (D-128).
  sessionNotes: { field: "/visits" },
  services: { staff: "/services" },
  settings: { staff: "/settings" },
  tasks: { staff: "/tasks", field: "/tasks" },
  time: { staff: "/time", field: "/time" },
  timeOff: { staff: "/time-off", field: "/time-off" },
  today: { staff: "/today", field: "/" },
  training: { staff: "/training", field: "/training" },
  visits: { staff: "/visits/list", field: "/visits" },
} as const satisfies Record<string, Partial<Record<WhatsNewApp, string>>>;
export type ReleasePlace = keyof typeof RELEASE_PLACES;

export interface ReleaseNoteWords {
  title: string;
  text: string;
}

/** Who a note is for in one app: these roles, or everyone in it (null), and the page it opens. */
export interface ReleaseNoteFor {
  roles: StaffRole[] | null;
  place: ReleasePlace | null;
}

export interface ReleaseNote {
  /** The note's file name, without .json. */
  id: string;
  kind: ReleaseNoteKind;
  apps: Partial<Record<ReleaseApp, ReleaseNoteFor>>;
  /** Also on tendline.app/whats-new. */
  website: boolean;
  requirements: string[];
  /** The pull request, once the release is cut. */
  pull: number | null;
  en: ReleaseNoteWords;
  /** Null for an internal note, or one only about the console: operators read English. */
  es: ReleaseNoteWords | null;
}

export interface Release {
  version: string;
  /** The day the release was cut, YYYY-MM-DD. */
  date: string;
  notes: ReleaseNote[];
}

/** One change on What's new. */
export interface WhatsNewItem {
  id: string;
  kind: Exclude<ReleaseNoteKind, "internal">;
  words: { en: ReleaseNoteWords; es: ReleaseNoteWords };
  /** It changes something this person uses in this app. */
  forYou: boolean;
  /** Where it opens, only when it is for this person. */
  place: { id: ReleasePlace; href: string } | null;
  /** The app it is about: this one when the note covers it. */
  app: ReleaseApp;
  /** The roles it is for in that app; null for everyone. */
  roles: StaffRole[] | null;
}

/** GET /api/v1/me/whats-new?app=staff|field (REL-18): newest release first. */
export interface WhatsNew {
  releases: Array<{ version: string; date: string; unread: boolean; items: WhatsNewItem[] }>;
}

/** What waits on What's new: how many changes for this person, and the newest release they are in. */
export interface WhatsNewCount {
  count: number;
  version: string;
}

/** Where the release notes were sent (REL-06). */
export interface ReleaseNotesSent {
  tenant: TenantRef;
  email: string;
  at: string;
  by: string;
}

/** REL-19: who gets an email after a release: the people who run the office. */
export const RELEASE_EMAIL_ROLES = ["owner", "operations"] as const satisfies readonly StaffRole[];

/** Where Tendline runs, as TENDLINE_ENV names it. */
export const TENDLINE_ENVIRONMENTS = ["dev", "staging", "prod"] as const;
export type TendlineEnvironment = (typeof TENDLINE_ENVIRONMENTS)[number];

/** One line in the console's Releases. version and date are null for the changes not in a release yet. */
export interface PlatformRelease {
  version: string | null;
  date: string | null;
  /** True for the newest code this console runs. */
  running: boolean;
  notes: ReleaseNote[];
  /** Newest first. */
  sent: ReleaseNotesSent[];
}

/** GET /api/v1/platform/releases: newest first. */
export interface PlatformReleases {
  /** The environment this console runs in; null on a laptop. */
  environment: TendlineEnvironment | null;
  items: PlatformRelease[];
}

/** POST /api/v1/platform/releases/{version}/send (REL-06). */
export interface ReleaseNotesSendInput {
  tenantId: string;
  email: string;
}
