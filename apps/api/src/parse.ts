// Request validation for the API. Each parser returns the clean values, or
// throws Invalid with the message for a 400. Bodies are checked here once; the
// route handlers trust the result.
import {
  CLIENT_PLACE_NAME_MAX,
  isDialablePhone,
  type ClientPlaceInput,
  type PortalShiftInput,
  REPORT_EMAIL_EVERY,
  type ReportScheduleInput,
  EARNING_CODE,
  NOTE_ANSWER_LIMITS,
  HOLIDAY_POLICIES,
  PAYROLL_LAYOUTS,
  RETENTION_RANGES,
  type RetentionRules,
  PRIVATE_PAY_SERVICES,
  FACILITY_TYPES,
  PRIVATE_PAY_UNITS,
  type CustomerInput,
  type FacilityInput,
  type NewFacilityInput,
  type SessionHeldInput,
  type PrivatePayService,
  type CustomerRateInput,
  type NewCustomerInput,
  type PrivateInvoiceInput,
  type PrivateInvoiceIssueInput,
  type PrivateInvoiceLineInput,
  type PrivateInvoiceVoidInput,
  type PrivatePaymentInput,
  CASE_ROLES,
  CONTACT_METHODS,
  CONTACT_RELATIONSHIPS,
  LEGAL_REPRESENTATIVES,
  type ContactInput,
  DIAGNOSIS_NAME_MAX,
  type DiagnosisInput,
  PLACE_KINDS,
  type PlaceAssignmentInput,
  type TeamMemberInput,
  MANUAL_REASONS,
  type GeoPoint,
  type ManualReason,
  CLIENT_SERVICES,
  NOTE_TEMPLATE_LIMITS,
  PLAN_TEMPLATE_LIMITS,
  PLAN_CHANGE_NOTE_MAX,
  PLAN_REVIEW_NOTE_MAX,
  type PlanTemplateInput,
  AGENCY_TIME_ZONES,
  ON_PRIMARY_TEXT,
  TEXT_CONTRAST_MIN,
  contrastRatio,
  type BrandingColorsInput,
  type BrandingContactInput,
  type BrandingSignInInput,
  SIGN_IN_LINE_MAX,
  SIGN_IN_LOGO_HEIGHT,
  type BrandingWordsInput,
  type AgencySetupInput,
  CRISIS_CONCERNS,
  CRISIS_OUTCOMES,
  FOLLOW_UP_KINDS,
  CLIENT_STATUSES,
  INVOICE_METHODS,
  LANGUAGES,
  TITLE_FORMS,
  PLAN_TYPES,
  REFERRAL_CONTACT_HOWS,
  REFERRAL_CONTACT_STEPS,
  REFERRAL_CONTACT_WHO,
  WAITLIST_REASONS,
  TASK_MAX,
  DECLINE_REASONS,
  REFERRAL_SOURCES,
  REFERRAL_URGENCIES,
  REFERRAL_RISKS,
  LIVING_SITUATIONS,
  GUARDIAN_ROLES,
  SERVICE_UNITS,
  SIGN_METHODS,
  SIGNER_ROLES,
  STAFF_ROLES,
  UNIT_ROUNDINGS,
  UNITS_PERIODS,
  SERVICE_LOG_PLACES,
  SERVICE_LOG_PLACES_WITH_WORDS,
  SERVICE_LOG_PLACE_DETAIL_MAX,
  type NoteField,
  type ServiceLogTemplateInput,
  type BookedVisit,
  VISIT_LOCATIONS,
  VISIT_CHANGE_SCOPES,
  type VisitChangeScope,
  WORKSHEET_GROUPINGS,
  type ClientService,
  type ServiceUnit,
  type ClientStatus,
  type CrisisCallInput,
  type CrisisConcern,
  type LocalTime,
  type OnCallShiftInput,
  type InvoiceMethod,
  type Language,
  type TitleForm,
  type PlanSectionTemplate,
  type PlanSectionValue,
  type PlanType,
  type ReferralAcceptInput,
  type ReferralInput,
  type PublicReferralInput,
  type ReferralContactInput,
  type ReferralDeclineInput,
  type ReferralDetailsInput,
  type ReferralWaitlistInput,
  type SamePersonInput,
  type SignerRole,
  type SignMethod,
  type StaffRole,
  type UnitRounding,
  type UnitsPeriod,
  SERVICE_LOG_TEXT_MAX,
  type ServiceLogSearch,
  type ServiceLogDetails,
  type ServiceLogLocationInput,
  type VisitLocation,
  type WorksheetGrouping,
  type InvoiceEnterInput,
  type PaymentInput,
  type HourTargetInput,
  type HolidayInput,
  type AgencyProfile,
  type LocalText,
  type WebsiteSettings,
  type WebsiteTeamInput,
  type WebsiteBlockInput,
  type WebsiteServiceInput,
  type WebsiteAboutInput,
  type TestimonialInput,
  TESTIMONIAL_NAME_MAX,
  TESTIMONIAL_QUOTE_MAX,
  TESTIMONIAL_ROLES,
  type WebsitePoint,
  ABOUT_INTRO_MAX,
  ABOUT_MISSION_MAX,
  ABOUT_STORY_MAX,
  MAX_POINTS,
  POINT_BODY_MAX,
  POINT_TITLE_MAX,
  MAX_SERVICE_STEPS,
  SERVICE_BODY_MAX,
  SERVICE_STEP_MAX,
  SERVICE_SUMMARY_MAX,
  MAX_SERVICE_ZIPS,
  type JobOpeningInput,
  JOB_SCHEDULES,
  JOB_TITLE_MAX,
  JOB_AREA_MAX,
  JOB_DESCRIPTION_MAX,
  type WebsiteBlockKind,
  type AudienceText,
  type WebsiteFact,
  type MovableBlockKind,
  AUDIENCES,
  BLOCK_FIELDS,
  BLOCK_BODY_MAX,
  BLOCK_TITLE_MAX,
  FACT_LABEL_MAX,
  FACT_VALUE_MAX,
  MAX_FACTS,
  MOVABLE_BLOCKS,
  type NoteTemplateInput,
  type AgencyRules,
  CONSULTANT_APP_RULES,
  type ConsultantAppRule,
  MILEAGE_STARTS,
  type MileageStart,
  RULE_RANGES,
  type NumberRule,
  RENEWAL_REASON_MAX,
  type RenewalRequestInput,
  MISSED_REASONS,
  type MissedInput,
} from "@tendline/contracts";
import { navStrings, TERM_KEYS, TERM_MAX } from "@tendline/i18n";
import { cleanLogAnswers, cleanLogFields, cleanNoteFields, cleanPlanSections, cleanSignerRoles } from "@tendline/domain";

export class Invalid extends Error {}

/**
 * AUTH-05: a save that breaks a soft rule. It is refused with 409 NEEDS_OK and
 * these words; the person reads them and sends the same save again with
 * `acknowledge: true` to go ahead.
 */
export class NeedsOk extends Error {}

/** D-170: the individual already has a visit then. Refused with 409 ALREADY_BOOKED, naming that visit, until the person says this is a different one. */
export class AlreadyBooked extends Error {
  readonly booked: BookedVisit;
  constructor(booked: BookedVisit) {
    super("This visit is already booked");
    this.booked = booked;
  }
}

/**
 * PLAT-07, CLIENT-04: a save that would make the crisis line the same number as the
 * office (the main or support phone). Refused with 400 CRISIS_LINE_SAME, so the form
 * can show its own words under the field it sent.
 */
export class CrisisLineSame extends Invalid {}

/** Whether a body says the person read the NeedsOk warning and goes ahead. */
export const acknowledges = (raw: unknown): boolean => typeof raw === "object" && raw !== null && (raw as Record<string, unknown>).acknowledge === true;

type Body = Record<string, unknown>;

const MAX_RATE_CENTS = 1_000_000;

export function asBody(body: unknown): Body {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Invalid("Send a JSON object");
  return body as Body;
}

/** Trimmed text, or null when empty. */
export function optionalText(v: unknown, label: string, max: number): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") throw new Invalid(`${label} must be text`);
  const s = v.trim();
  if (s.length > max) throw new Invalid(`${label} must be ${max} characters or fewer`);
  return s || null;
}

/** VISIT-03, APPR-02: the name a saved community place goes by. */
export function parseClientPlace(body: unknown): ClientPlaceInput {
  const b = asBody(body);
  return { name: requiredText(b.name, "Place name", 2, CLIENT_PLACE_NAME_MAX) };
}

export function requiredText(v: unknown, label: string, min: number, max: number): string {
  const s = optionalText(v, label, max);
  if (!s || s.length < min) throw new Invalid(min > 1 ? `${label} must be ${min} to ${max} characters` : `Enter the ${label.toLowerCase()}`);
  return s;
}

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], label: string): T {
  if (!allowed.includes(v as T)) throw new Invalid(`${label} must be one of: ${allowed.join(", ")}`);
  return v as T;
}

/** A real calendar date written YYYY-MM-DD. */
/**
 * The latest calendar day anywhere on Earth now (UTC+14). A plain date such as
 * a date of birth is checked against it, so no one is told their own today is
 * "in the future" because the server is in another zone (D-26).
 */
const latestToday = () => new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10);

export function isoDate(v: unknown, label: string): string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) {
    throw new Invalid(`${label} must be a date written YYYY-MM-DD`);
  }
  if (new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== v) throw new Invalid(`${label} is not a real date`);
  return v;
}

function rateCents(v: unknown): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v <= 0 || v > MAX_RATE_CENTS) {
    throw new Invalid("Rate must be more than $0.00 and at most $10,000.00");
  }
  return v;
}

export interface CenterChanges {
  name?: string;
  shortName?: string | null;
  counties?: string[];
  invoiceMethod?: InvoiceMethod;
  worksheetGrouping?: WorksheetGrouping;
  unitRounding?: UnitRounding;
  unitsPeriod?: UnitsPeriod;
  layoutCheckedOn?: string | null;
  vendorContactName?: string | null;
  vendorContactPhone?: string | null;
  sirPhone?: string | null;
  sirFax?: string | null;
  sirFormUrl?: string | null;
  ebillingNotes?: string | null;
  active?: boolean;
}

/** A Regional Center body. Only the fields sent are returned, so PATCH changes only those. */
export function parseCenter(raw: unknown, requireName: boolean): CenterChanges {
  const b = asBody(raw);
  const out: CenterChanges = {};
  if (b.name !== undefined || requireName) out.name = requiredText(b.name, "Name", 2, 200);
  if (b.shortName !== undefined) out.shortName = optionalText(b.shortName, "Short name", 20);
  if (b.counties !== undefined) {
    if (!Array.isArray(b.counties) || b.counties.length > 40) throw new Invalid("Counties must be a list of up to 40 names");
    out.counties = b.counties.map((c) => requiredText(c, "County", 2, 60));
  }
  if (b.invoiceMethod !== undefined) out.invoiceMethod = oneOf(b.invoiceMethod, INVOICE_METHODS, "Invoice method");
  if (b.worksheetGrouping !== undefined) out.worksheetGrouping = oneOf(b.worksheetGrouping, WORKSHEET_GROUPINGS, "Grouping");
  if (b.unitRounding !== undefined) out.unitRounding = oneOf(b.unitRounding, UNIT_ROUNDINGS, "Unit rounding");
  if (b.unitsPeriod !== undefined) out.unitsPeriod = oneOf(b.unitsPeriod, UNITS_PERIODS, "Units on an authorization");
  if (b.layoutCheckedOn !== undefined) {
    out.layoutCheckedOn = b.layoutCheckedOn === null ? null : isoDate(b.layoutCheckedOn, "Layout checked on");
  }
  if (b.vendorContactName !== undefined) out.vendorContactName = optionalText(b.vendorContactName, "Contact name", 120);
  if (b.vendorContactPhone !== undefined) out.vendorContactPhone = optionalText(b.vendorContactPhone, "Contact phone", 40);
  if (b.sirPhone !== undefined) out.sirPhone = optionalText(b.sirPhone, "Phone for special incident reports", 40);
  if (b.sirFax !== undefined) out.sirFax = optionalText(b.sirFax, "Fax for special incident reports", 40);
  if (b.sirFormUrl !== undefined) {
    const url = optionalText(b.sirFormUrl, "Online form", 500);
    if (url && !/^https:\/\/[^\s]+$/.test(url)) throw new Invalid("Enter the online form's address, starting https://");
    out.sirFormUrl = url;
  }
  if (b.ebillingNotes !== undefined) out.ebillingNotes = optionalText(b.ebillingNotes, "Notes for billing", 2000);
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    out.active = b.active;
  }
  return out;
}

export function parseService(raw: unknown, partner = false) {
  const b = asBody(raw);
  return {
    service: {
      name: requiredText(b.name, "Service name", 2, 120),
      // D-179: a community partner may have no vendor number for the agency.
      vendorNumber: partner ? optionalText(b.vendorNumber, "Vendor number", 20) : requiredText(b.vendorNumber, "Vendor number", 1, 20),
      serviceCode: requiredText(b.serviceCode, "Service code", 1, 20),
      subCode: optionalText(b.subCode, "Sub-code", 10),
      unit: oneOf(b.unit, SERVICE_UNITS, "Unit"),
      kind: oneOf(b.kind, CLIENT_SERVICES, "Kind of service"),
    },
    rate: parseRate(b),
  };
}

/** PLAT-07 (D-114): a change to a service: only the fields sent. A rate and its start date come together, as a new rate. */
export function parseServiceChange(raw: unknown) {
  const b = asBody(raw);
  const s: Partial<{ name: string; vendorNumber: string | null; serviceCode: string; subCode: string | null; unit: ServiceUnit; kind: ClientService; active: boolean }> = {};
  if (b.name !== undefined) s.name = requiredText(b.name, "Service name", 2, 120);
  if (b.vendorNumber !== undefined) s.vendorNumber = optionalText(b.vendorNumber, "Vendor number", 20);
  if (b.serviceCode !== undefined) s.serviceCode = requiredText(b.serviceCode, "Service code", 1, 20);
  if (b.subCode !== undefined) s.subCode = optionalText(b.subCode, "Sub-code", 10);
  if (b.unit !== undefined) s.unit = oneOf(b.unit, SERVICE_UNITS, "Unit");
  if (b.kind !== undefined) s.kind = oneOf(b.kind, CLIENT_SERVICES, "Kind of service");
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    s.active = b.active;
  }
  return { service: s, rate: b.rateCents !== undefined || b.effectiveFrom !== undefined ? parseRate(b) : null };
}

export function parseRate(raw: unknown) {
  const b = asBody(raw);
  return { rateCents: rateCents(b.rateCents), effectiveFrom: isoDate(b.effectiveFrom, "Start date") };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function id(v: unknown, label: string): string {
  if (typeof v !== "string" || !UUID_RE.test(v)) throw new Invalid(`Choose the ${label}`);
  return v;
}

export interface ClientChanges {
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
}

/** A client body (CLIENT-01). On create, name, date of birth, Regional Center and a service are required. */
export function parseClient(raw: unknown, creating: boolean): ClientChanges {
  const b = asBody(raw);
  const out: ClientChanges = {};
  const has = (k: string) => b[k] !== undefined || (creating && ["firstName", "lastName", "dob", "regionalCenterId", "services"].includes(k));
  if (has("firstName")) out.firstName = requiredText(b.firstName, "First name", 1, 80);
  if (has("lastName")) out.lastName = requiredText(b.lastName, "Last name", 1, 80);
  if (b.preferredName !== undefined) out.preferredName = optionalText(b.preferredName, "Preferred name", 80);
  if (has("dob")) {
    out.dob = isoDate(b.dob, "Date of birth");
    if (out.dob > latestToday()) throw new Invalid("Date of birth can't be in the future");
  }
  if (b.uci !== undefined) {
    out.uci = optionalText(b.uci, "UCI", 7);
    if (out.uci && !/^\d{7}$/.test(out.uci)) throw new Invalid("UCI must be 7 digits");
  }
  if (has("regionalCenterId")) out.regionalCenterId = id(b.regionalCenterId, "Regional Center");
  if (has("services")) {
    if (!Array.isArray(b.services) || !b.services.length) throw new Invalid("Choose at least one service");
    out.services = [...new Set(b.services.map((s) => oneOf(s, CLIENT_SERVICES, "Service")))];
  }
  if (b.status !== undefined) out.status = oneOf(b.status, CLIENT_STATUSES, "Status");
  if (b.language !== undefined) out.language = oneOf(b.language, LANGUAGES, "Language");
  if (b.addressLine !== undefined) out.addressLine = optionalText(b.addressLine, "Address", 200);
  if (b.city !== undefined) out.city = optionalText(b.city, "City", 80);
  if (b.zip !== undefined) {
    out.zip = optionalText(b.zip, "ZIP code", 10);
    if (out.zip && !/^\d{5}(-\d{4})?$/.test(out.zip)) throw new Invalid("ZIP code must be 5 digits");
  }
  if (b.coordinatorName !== undefined) out.coordinatorName = optionalText(b.coordinatorName, "Service Coordinator", 120);
  if (b.coordinatorEmail !== undefined) {
    out.coordinatorEmail = optionalText(b.coordinatorEmail, "Coordinator email", 200);
    if (out.coordinatorEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.coordinatorEmail)) throw new Invalid("Coordinator email is not an email address");
  }
  if (b.coordinatorPhone !== undefined) out.coordinatorPhone = optionalText(b.coordinatorPhone, "Coordinator phone", 40);
  if (b.bcbaId !== undefined) out.bcbaId = b.bcbaId === null || b.bcbaId === "" ? null : id(b.bcbaId, "BCBA");
  if (b.facilityId !== undefined) out.facilityId = b.facilityId === null || b.facilityId === "" ? null : id(b.facilityId, "Facility");
  return out;
}

/** AUTH-01: the terms of one authorization. */
export function parseAuthorization(raw: unknown) {
  const b = asBody(raw);
  return { vendorServiceId: id(b.vendorServiceId, "service"), ...parseAuthorizationTerms(b) };
}

/** AUTH-07: the terms a new version of an authorization can change. The service stays. */
export function parseAuthorizationTerms(raw: unknown) {
  const b = asBody(raw);
  const startDate = isoDate(b.startDate, "Start date");
  const endDate = isoDate(b.endDate, "End date");
  if (endDate < startDate) throw new Invalid("End date must be on or after the start date");
  const units = b.unitsAuthorized;
  if (typeof units !== "number" || !Number.isFinite(units) || units <= 0 || units > 99_999 || Math.round(units * 100) !== units * 100) {
    throw new Invalid("Units must be more than 0, with at most 2 decimals");
  }
  // D-178: the units staff may use, at most the units authorized. Left out, all of them.
  const approved = b.unitsApproved ?? units;
  if (typeof approved !== "number" || !Number.isFinite(approved) || approved <= 0 || Math.round(approved * 100) !== approved * 100) {
    throw new Invalid("Approved units must be more than 0, with at most 2 decimals");
  }
  if (approved > units) throw new Invalid(`Approved units can be at most the units authorized, ${units}`);
  return {
    number: requiredText(b.number, "Authorization number", 1, 30),
    startDate,
    endDate,
    unitsAuthorized: units,
    unitsApproved: approved,
  };
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export interface StaffChanges {
  name?: string;
  email?: string;
  roles?: StaffRole[];
  title?: string;
  region?: string | null;
  phone?: string | null;
  supervisorId?: string | null;
  languages?: Language[];
  startDate?: string | null;
  active?: boolean;
  leavesOn?: string | null;
  payrollId?: string | null;
  commuteMiles?: number;
  titleForm?: TitleForm;
}

/** STAFF-01: a staff body. On create, name, email, roles and title are required. */
export function parseStaff(raw: unknown, creating: boolean): StaffChanges {
  const b = asBody(raw);
  const out: StaffChanges = {};
  const has = (k: string) => b[k] !== undefined || (creating && ["name", "email", "roles", "title"].includes(k));
  if (has("name")) out.name = requiredText(b.name, "Name", 2, 120);
  if (has("email")) {
    out.email = requiredText(b.email, "Email", 3, 200).toLowerCase();
    if (!EMAIL.test(out.email)) throw new Invalid("Email is not an email address");
  }
  if (has("roles")) {
    if (!Array.isArray(b.roles) || !b.roles.length) throw new Invalid("Choose at least one role");
    out.roles = [...new Set(b.roles.map((r) => oneOf(r, STAFF_ROLES, "Role")))];
  }
  if (has("title")) out.title = requiredText(b.title, "Job title", 2, 80);
  if (b.region !== undefined) out.region = optionalText(b.region, "Region", 40);
  if (b.phone !== undefined) out.phone = optionalText(b.phone, "Phone", 40);
  if (b.supervisorId !== undefined) out.supervisorId = b.supervisorId === null || b.supervisorId === "" ? null : id(b.supervisorId, "supervisor");
  if (b.languages !== undefined) {
    if (!Array.isArray(b.languages) || b.languages.length > 10) throw new Invalid("Languages must be a list of up to 10");
    out.languages = [...new Set(b.languages.map((l) => oneOf(l, LANGUAGES, "Language")))];
    if (!out.languages.length) throw new Invalid("Choose at least one language");
  }
  if (b.startDate !== undefined) out.startDate = b.startDate === null || b.startDate === "" ? null : isoDate(b.startDate, "Start date");
  if (b.payrollId !== undefined) out.payrollId = optionalText(b.payrollId, "Payroll ID", 40);
  if (b.commuteMiles !== undefined) {
    const m = b.commuteMiles === "" || b.commuteMiles === null ? 0 : Number(b.commuteMiles);
    if (!Number.isFinite(m) || m < 0 || m > 200) throw new Invalid("Usual commute must be 0 to 200 miles");
    out.commuteMiles = Math.round(m * 10) / 10;
  }
  if (b.titleForm !== undefined) out.titleForm = oneOf(b.titleForm, TITLE_FORMS, "Spanish title form");
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    out.active = b.active;
  }
  // D-59: a last day, or null to take it back. Switching someone on or off now ends it.
  if (b.leavesOn !== undefined) out.leavesOn = b.leavesOn === null || b.leavesOn === "" ? null : isoDate(b.leavesOn, "Last day");
  if (out.active !== undefined) {
    if (out.leavesOn) throw new Invalid("Send a last day or a status, not both");
    out.leavesOn = null;
  }
  return out;
}

/** STAFF-02: one credential. Whether it needs an expiry date depends on its type, checked by the route. */
export function parseCredential(raw: unknown) {
  const b = asBody(raw);
  const issuedOn = b.issuedOn === undefined || b.issuedOn === null || b.issuedOn === "" ? null : isoDate(b.issuedOn, "Issue date");
  const expiresOn = b.expiresOn === undefined || b.expiresOn === null || b.expiresOn === "" ? null : isoDate(b.expiresOn, "Expiry date");
  if (issuedOn && expiresOn && expiresOn <= issuedOn) throw new Invalid("Expiry date must be after the issue date");
  return {
    credentialTypeId: id(b.credentialTypeId, "credential"),
    number: optionalText(b.number, "Number", 40),
    issuedOn,
    expiresOn,
  };
}

/** A domain rule's refusal, said to the person as it is. */
function orInvalid<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    throw new Invalid((e as Error).message);
  }
}

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export function clock(v: unknown, label: string): string {
  if (typeof v !== "string" || !CLOCK.test(v)) throw new Invalid(`${label} must be a time written HH:MM`);
  return v;
}

export interface VisitChanges {
  clientId?: string;
  authorizationId?: string;
  staffId?: string;
  day?: string;
  start?: string;
  end?: string;
  location?: VisitLocation;
  facilityId?: string | null;
  cancelReason?: string;
  /** AUTH-05: the person read the warning and books anyway. */
  acknowledge?: boolean;
  /** SCHED-01: this visit only, or it and its series' later visits. */
  scope?: VisitChangeScope;
  /** D-170: the exact location. It wins over `location`. */
  place?: ServiceLogLocationInput;
  /** What is written on the service log, read once its service's form is known. */
  details?: unknown;
  /** The person says it is not the visit the individual already has then. */
  different?: boolean;
}

/**
 * POST /visits needs every field; PATCH /visits/:id takes the ones that change,
 * or { status: "cancelled", cancelReason } on its own. Times are on the reader's clock (D-26).
 */
export function parseVisit(raw: unknown, creating: boolean): VisitChanges {
  const b = asBody(raw);
  const scope = b.scope === undefined ? undefined : oneOf(b.scope, VISIT_CHANGE_SCOPES, "Which visits");
  if (!creating && b.status !== undefined) {
    if (b.status !== "cancelled") throw new Invalid("A visit's status can only be changed to cancelled here");
    return { cancelReason: requiredText(b.cancelReason, "Reason", 1, 500), ...(scope ? { scope } : {}) };
  }
  const out: VisitChanges = {};
  if (creating || b.clientId !== undefined) out.clientId = id(b.clientId, "client");
  if (creating || b.authorizationId !== undefined) out.authorizationId = id(b.authorizationId, "authorization");
  if (b.place !== undefined) out.place = parseServiceLogLocation(b.place);
  if (b.details !== undefined) out.details = b.details;
  if (creating || b.staffId !== undefined) out.staffId = id(b.staffId, "staff member");
  if (creating || b.day !== undefined) out.day = isoDate(b.day, "Date");
  if (creating || b.start !== undefined) out.start = clock(b.start, "Start time");
  if (creating || b.end !== undefined) out.end = clock(b.end, "End time");
  if (!out.place && (creating || b.location !== undefined)) out.location = oneOf(b.location, VISIT_LOCATIONS, "Location");
  if (b.facilityId !== undefined) out.facilityId = b.facilityId === null || b.facilityId === "" ? null : id(b.facilityId, "Facility");
  if (out.start && out.end && out.end <= out.start) throw new Invalid("The end time must be after the start time");
  if (!creating && Object.keys(out).length === 0) throw new Invalid("Send at least one change");
  if (b.acknowledge === true) out.acknowledge = true;
  if (b.different === true) out.different = true;
  if (scope && !creating) out.scope = scope;
  return out;
}

const TOKEN = /^[A-Z2-7]{26}$/;

function geoPoint(v: unknown): GeoPoint | null {
  if (v === null || v === undefined) return null;
  const p = asBody(v);
  const num = (x: unknown, label: string, min: number, max: number) => {
    if (typeof x !== "number" || !Number.isFinite(x) || x < min || x > max) throw new Invalid(`${label} must be a number from ${min} to ${max}`);
    return x;
  };
  return {
    lat: Number(num(p.lat, "Latitude", -90, 90).toFixed(6)),
    lng: Number(num(p.lng, "Longitude", -180, 180).toFixed(6)),
    accuracyMeters: Math.round(num(p.accuracyMeters, "Accuracy", 0, 100_000)),
  };
}

function deviceTime(v: unknown): Date {
  const d = typeof v === "string" ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) throw new Invalid("Device time must be an ISO 8601 time");
  return d;
}

export interface CheckIn {
  method: "qr" | "manual" | "site";
  token: string | null;
  reason: ManualReason | null;
  note: string | null;
  point: GeoPoint | null;
  deviceTime: Date;
}

/** POST /visits/:id/check-in: a visit code's token, or a manual check-in with its reason. */
export function parseCheckIn(raw: unknown): CheckIn {
  const b = asBody(raw);
  const method = oneOf(b.method, ["qr", "manual", "site"] as const, "Method");
  if (method === "qr" && (typeof b.token !== "string" || !TOKEN.test(b.token))) throw new Invalid("That code isn't a visit code. Scan it again, or check in by hand");
  return {
    method,
    token: method === "qr" ? (b.token as string) : null,
    reason: method === "manual" ? oneOf(b.reason, MANUAL_REASONS, "Reason") : null,
    note: method === "manual" ? optionalText(b.note, "Note", 500) : null,
    point: geoPoint(b.point),
    deviceTime: deviceTime(b.deviceTime),
  };
}

/**
 * PUT /visits/:id/mileage (EXP-02): miles in tenths, with a reason when they
 * differ from the worked-out miles. None claimed, or none worked out, owes none.
 */
export function parseMileageClaim(raw: unknown, calculated: number | null): { claimedMiles: number; reason: string | null } {
  const b = asBody(raw);
  const m = b.claimedMiles;
  if (typeof m !== "number" || !Number.isFinite(m) || m < 0 || m > 500) throw new Invalid("Miles must be a number from 0 to 500");
  const claimedMiles = Math.round(m * 10) / 10;
  if (claimedMiles === (calculated ?? 0)) return { claimedMiles, reason: null };
  if ((claimedMiles === 0 || calculated === null) && (typeof b.reason !== "string" || !b.reason.trim())) return { claimedMiles, reason: null };
  return { claimedMiles, reason: requiredText(b.reason, "Reason", 1, 500) };
}

/** VISIT-26: PUT /visits/:id/service-log/location. */
export function parseServiceLogLocation(raw: unknown): ServiceLogLocationInput {
  const b = asBody(raw);
  const place = oneOf(b.place, SERVICE_LOG_PLACES, "Location");
  if (place !== "facility") {
    const where = (SERVICE_LOG_PLACES_WITH_WORDS as readonly string[]).includes(place);
    return { place, detail: where ? optionalText(b.detail, "Where", SERVICE_LOG_PLACE_DETAIL_MAX) : null };
  }
  if (typeof b.facilityId !== "string" || !UUID_RE.test(b.facilityId)) throw new Invalid("Choose the facility");
  return { place, facilityId: b.facilityId };
}

/** The words of a name search: POST /approvals/search, /me/service-logs/search and /me/notes/search. */
export function parseSearchWords(raw: unknown): ServiceLogSearch {
  return { q: requiredText(asBody(raw).q, "Search", 1, 100) };
}

/** A list asked for by words typed (D-161): the words, and the filters, sort and page beside them. */
export function parseListSearch(raw: unknown): { q: string; get: (key: string) => string | undefined } {
  const b = asBody(raw);
  return { q: parseSearchWords(raw).q, get: (key) => (typeof b[key] === "string" && b[key] ? b[key] : undefined) };
}

/** VISIT-27, VISIT-28: PUT /visits/:id/service-log/details, on the log's form. All as they stand; an empty one is taken away. */
export function parseServiceLogDetails(raw: unknown, fields: readonly NoteField[]): ServiceLogDetails {
  const b = asBody(raw);
  return {
    servicesPerformed: optionalText(b.servicesPerformed, "Services performed", SERVICE_LOG_TEXT_MAX),
    additionalDetails: optionalText(b.additionalDetails, "Additional details", SERVICE_LOG_TEXT_MAX),
    answers: orInvalid(() => cleanLogAnswers(fields, b.answers)),
  };
}

/** POST /visits/:id/check-out. */
export function parseCheckOut(raw: unknown): { point: GeoPoint | null; deviceTime: Date } {
  const b = asBody(raw);
  return { point: geoPoint(b.point), deviceTime: deviceTime(b.deviceTime) };
}

/** POST /visits/:id/approve takes an optional comment; send-back and reopen need one. */
export function parseApproval(raw: unknown, commentRequired: boolean): { comment: string | null } {
  const b = asBody(raw);
  return { comment: commentRequired ? requiredText(b.comment, "Comment", 1, 1000) : optionalText(b.comment, "Comment", 1000) };
}

// Plans (CLIENT-02). A section's words are checked against the kind its template gives it.

export function parsePlanCreate(raw: unknown): { clientId: string; type: PlanType } {
  const b = asBody(raw);
  if (typeof b.clientId !== "string" || !UUID_RE.test(b.clientId)) throw new Invalid("Choose the individual");
  return { clientId: b.clientId, type: oneOf(b.type, PLAN_TYPES, "Plan type") };
}

const MAX_ITEMS = { list: 30, steps: 12, rows: 20 } as const;

function items(v: unknown, label: string, kind: keyof typeof MAX_ITEMS): unknown[] {
  if (!Array.isArray(v)) throw new Invalid(`${label} must be a list`);
  if (v.length > MAX_ITEMS[kind]) throw new Invalid(`${label} can have at most ${MAX_ITEMS[kind]} entries`);
  return v;
}

function fields(v: unknown, label: string): Body {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Invalid(`Each entry in ${label} must be an object`);
  return v as Body;
}

/** One section's new words. Empty lines are dropped; a section can be emptied. */
export function parsePlanSection(raw: unknown, sections: readonly PlanSectionTemplate[]): { key: string; value: PlanSectionValue } {
  const b = asBody(raw);
  const section = sections.find((s) => s.key === b.key);
  if (!section) throw new Invalid("That section is not in this plan's template");
  const label = section.title;
  switch (section.kind) {
    case "text":
      return { key: section.key, value: optionalText(b.value ?? "", label, 4000) ?? "" };
    case "list":
      return {
        key: section.key,
        value: items(b.value, label, "list")
          .map((x) => optionalText(x, label, 300))
          .filter((x): x is string => x !== null),
      };
    case "steps":
      return {
        key: section.key,
        value: items(b.value, label, "steps")
          .map((x) => fields(x, label))
          .map((x) => ({ title: optionalText(x.title, "Step title", 80) ?? "", do: optionalText(x.do, "Do", 400) ?? "", say: optionalText(x.say, "Say", 400) ?? "" }))
          .filter((x) => x.title || x.do || x.say)
          .map((x, i) => {
            if (!x.title) throw new Invalid(`Step ${i + 1} needs a title`);
            return x;
          }),
      };
    case "rows":
      return {
        key: section.key,
        value: items(b.value, label, "rows")
          .map((x) => fields(x, label))
          .map((x) => ({ label: optionalText(x.label, "Label", 120) ?? "", detail: optionalText(x.detail, "Detail", 500) ?? "" }))
          .filter((x) => x.label || x.detail)
          .map((x, i) => {
            if (!x.label) throw new Invalid(`Row ${i + 1} of ${label} needs a label`);
            return x;
          }),
      };
  }
}

/** Who signs, in order. At least one. */
export function parsePlanSigners(raw: unknown): Array<{ role: SignerRole; name: string; staffId: string | null; contactId: string | null }> {
  const b = asBody(raw);
  if (!Array.isArray(b.signers) || b.signers.length === 0) throw new Invalid("Add at least one person to sign");
  if (b.signers.length > 8) throw new Invalid("A plan can have at most 8 signers");
  return b.signers.map((x, i) => {
    const s = fields(x, "signers");
    const staffId = s.staffId === undefined || s.staffId === null || s.staffId === "" ? null : s.staffId;
    if (staffId !== null && (typeof staffId !== "string" || !UUID_RE.test(staffId))) throw new Invalid(`Signer ${i + 1}: choose a staff member`);
    const contactId = s.contactId === undefined || s.contactId === null || s.contactId === "" ? null : s.contactId;
    if (contactId !== null && (typeof contactId !== "string" || !UUID_RE.test(contactId))) throw new Invalid(`Signer ${i + 1}: choose one of the individual's contacts`);
    if (staffId !== null && contactId !== null) throw new Invalid(`Signer ${i + 1}: choose a staff member or a contact, not both`);
    return { role: oneOf(s.role, SIGNER_ROLES, `Signer ${i + 1} role`), name: requiredText(s.name, `Signer ${i + 1} name`, 1, 120), staffId, contactId };
  });
}

/** PORTAL-03: sending a plan for signature, with the optional day to sign by. The route refuses a day before today. */
export function parsePlanSend(raw: unknown): { signBy: string | null } {
  if (raw === null || raw === undefined) return { signBy: null };
  const b = asBody(raw);
  if (b.signBy === undefined || b.signBy === null || b.signBy === "") return { signBy: null };
  return { signBy: isoDate(b.signBy, "Sign by") };
}

/** CLIENT-02: who reviews a plan draft. */
export function parsePlanReviewAsk(raw: unknown): { reviewerId: string } {
  const b = asBody(raw);
  if (typeof b.reviewerId !== "string" || !UUID_RE.test(b.reviewerId)) throw new Invalid("Choose who reviews the plan");
  return { reviewerId: b.reviewerId };
}

/** CLIENT-02: the reviewer's answer. Sending a draft back needs a note that says what to change. */
export function parsePlanReviewAnswer(raw: unknown): { reviewed: boolean; note: string | null } {
  const b = asBody(raw);
  if (typeof b.reviewed !== "boolean") throw new Invalid("Say whether the plan is reviewed or goes back");
  const note = optionalText(b.note, "The note", PLAN_REVIEW_NOTE_MAX);
  if (!b.reviewed && !note) throw new Invalid("Enter what to change");
  return { reviewed: b.reviewed, note };
}

/** Recording a signature: how, and on what day. Never a day after today (checked by the route). Staff never record a portal signature: only the signer makes one. */
export function parsePlanSign(raw: unknown): { method: Exclude<SignMethod, "portal">; signedOn: string } {
  const b = asBody(raw);
  const method = oneOf(b.method, SIGN_METHODS, "How it was signed");
  if (method === "portal") throw new Invalid("Only the signer signs in the portal. Record a paper signature instead");
  return { method, signedOn: isoDate(b.signedOn, "Date signed") };
}

/** What a signature pad draws: "M12 40 L14 41 ...", whole numbers in a 300 × 120 box. */
const SIGNATURE_PATH = /^(?:[ML]\d{1,3} \d{1,3} ?)+$/;

/** POST /portal/plans/:id/sign: the signer's typed name and drawn signature, or the typed name alone (signature null). */
/** PORTAL-03: what the family wants changed, in their words. */
export function parsePortalChange(raw: unknown): { note: string } {
  const b = asBody(raw);
  return { note: requiredText(b.note, "Change you want", 1, PLAN_CHANGE_NOTE_MAX) };
}

export function parsePortalSign(raw: unknown): { signerId: string; name: string; signature: string | null } {
  const b = asBody(raw);
  if (b.agreed !== true) throw new Invalid("Tick the box to say you have read the plan");
  const name = requiredText(b.name, "Your full name", 2, 120);
  if (b.signature === null) return { signerId: id(b.signerId, "signer"), name, signature: null };
  const signature = typeof b.signature === "string" ? b.signature.trim() : "";
  if ((signature.match(/L/g) ?? []).length < 4) throw new Invalid("Sign in the box with your finger or mouse");
  if (signature.length > 60000 || !SIGNATURE_PATH.test(signature)) throw new Invalid("That signature could not be read. Clear it and sign again");
  return { signerId: id(b.signerId, "signer"), name, signature };
}

/** A local day and clock: { day: "YYYY-MM-DD", time: "HH:MM" }. */
function localTime(v: unknown, label: string): LocalTime {
  const b = fields(v, label);
  return { day: isoDate(b.day, `${label} date`), time: clock(b.time, `${label} time`) };
}

const stamp = (t: LocalTime) => `${t.day}T${t.time}`;

/** PORTAL-04: one shift on a facility's roster, up to 24 hours. */
export function parsePortalShift(raw: unknown): PortalShiftInput {
  const b = asBody(raw);
  const start = localTime(b.start, "Start");
  const end = localTime(b.end, "End");
  const minutes = (Date.parse(`${stamp(end)}:00Z`) - Date.parse(`${stamp(start)}:00Z`)) / 60_000;
  if (minutes <= 0) throw new Invalid("A shift ends after it starts");
  if (minutes > 24 * 60) throw new Invalid("A shift is at most 24 hours");
  return { personId: id(b.personId, "person"), facilityId: id(b.facilityId, "facility"), start, end };
}

/** PUT /on-call: the week's shifts that have not ended, in any order. Overlaps are refused here and by the database. */
export function parseOnCallWeek(raw: unknown): { week: string; shifts: OnCallShiftInput[] } {
  const b = asBody(raw);
  const week = isoDate(b.week, "Week");
  if (new Date(`${week}T00:00:00Z`).getUTCDay() !== 1) throw new Invalid("A roster week starts on a Monday");
  if (!Array.isArray(b.shifts)) throw new Invalid("Send the week's shifts");
  if (b.shifts.length > 40) throw new Invalid("A week can have at most 40 shifts");
  const shifts = b.shifts.map((x, i) => {
    const r = fields(x, "shifts");
    const shift = { staffId: id(r.staffId, `person for shift ${i + 1}`), start: localTime(r.start, `Shift ${i + 1} start`), end: localTime(r.end, `Shift ${i + 1} end`) };
    if (stamp(shift.end) <= stamp(shift.start)) throw new Invalid(`Shift ${i + 1}: the end must be after the start`);
    return shift;
  });
  const order = shifts.map((_, i) => i).sort((a, b) => stamp(shifts[a]!.start).localeCompare(stamp(shifts[b]!.start)));
  for (let i = 1; i < order.length; i++) {
    const [a, b] = [order[i - 1]!, order[i]!];
    if (stamp(shifts[b]!.start) < stamp(shifts[a]!.end)) {
      throw new Invalid(`Shifts ${Math.min(a, b) + 1} and ${Math.max(a, b) + 1} overlap: one person is on call at a time`);
    }
  }
  return { week, shifts: order.map((i) => shifts[i]!) };
}

/** POST /crisis-calls (CRISIS-02, CRISIS-04). */
/** CRISIS-02: what is happening, one or more, kept in list order with no repeats. */
function concernsOf(raw: unknown): CrisisConcern[] {
  const given = raw === undefined || raw === null || raw === "" ? [] : Array.isArray(raw) ? raw : [raw];
  const picked = new Set(given.map((x) => oneOf(x, CRISIS_CONCERNS, "What's happening")));
  if (!picked.size) throw new Invalid("Choose what's happening");
  return CRISIS_CONCERNS.filter((k) => picked.has(k));
}

/** CRISIS-02: the plan steps tried on a call, by title; each once. */
function stepsUsedOf(raw: unknown): string[] {
  const given = raw === undefined || raw === null || raw === "" ? [] : Array.isArray(raw) ? raw : [raw];
  if (given.length > NOTE_ANSWER_LIMITS.steps) throw new Invalid(`Plan steps used: at most ${NOTE_ANSWER_LIMITS.steps}`);
  return [...new Set(given.map((x) => requiredText(x, "Plan step", 1, NOTE_ANSWER_LIMITS.step)))];
}

export function parseCrisisCall(raw: unknown): CrisisCallInput {
  const b = asBody(raw);
  const followUp = oneOf(b.followUp ?? "none", FOLLOW_UP_KINDS, "Follow-up");
  let minutes: number | null = null;
  if (b.minutes !== null && b.minutes !== undefined && b.minutes !== "") {
    if (typeof b.minutes !== "number" || !Number.isInteger(b.minutes) || b.minutes < 1 || b.minutes > 600) {
      throw new Invalid("Length must be a whole number of minutes, 1 to 600");
    }
    minutes = b.minutes;
  }
  return {
    phoneCallId: blank(b.phoneCallId) ? null : id(b.phoneCallId, "phone call"),
    clientId: id(b.clientId, "client"),
    takenBy: id(b.takenBy, "person who took the call"),
    receivedAt: localTime(b.receivedAt, "Call"),
    minutes,
    caller: requiredText(b.caller, "Caller", 1, 120),
    callerLanguage: blank(b.callerLanguage) ? null : oneOf(b.callerLanguage, LANGUAGES, "Caller's language"),
    concerns: concernsOf(b.concerns),
    stepsUsed: stepsUsedOf(b.stepsUsed),
    emergencyCalledAt: blank(b.emergencyCalledAt) ? null : localTime(b.emergencyCalledAt, "911 call"),
    situation: requiredText(b.situation, "What happened", 1, 2000),
    actions: optionalText(b.actions, "What you did", 2000) ?? "",
    outcome: oneOf(b.outcome, CRISIS_OUTCOMES, "Outcome"),
    followUp,
    followUpStaffId: followUp === "none" ? null : id(b.followUpStaffId, "person who follows up"),
    followUpNote: followUp === "none" ? "" : (optionalText(b.followUpNote, "Follow-up note", 500) ?? ""),
  };
}

/** REF-03: a referral that came by email or phone. The public form will use the same fields. */
const blank = (v: unknown) => v === undefined || v === null || v === "";

/** A box a form ticked. */
const ticked = (v: unknown) => v === true || v === "on" || v === "true" || v === "yes";

/** What each detail of a referral must be, for a new one (REF-03) and for a fix (D-117). A form sends ticked boxes as repeated fields. */
const REFERRAL_DETAILS: { [K in keyof Required<ReferralDetailsInput>]: (v: unknown) => Required<ReferralDetailsInput>[K] } = {
  regionalCenterId: (v) => id(v, "Regional Center"),
  coordinatorName: (v) => requiredText(v, "Service Coordinator", 1, 120),
  coordinatorEmail: (v) => {
    const email = optionalText(v, "Coordinator email", 200);
    if (email && !EMAIL.test(email)) throw new Invalid("Coordinator email is not an email address");
    return email;
  },
  coordinatorPhone: (v) => optionalText(v, "Coordinator phone", 40),
  firstName: (v) => requiredText(v, "First name", 1, 80),
  lastName: (v) => requiredText(v, "Last name", 1, 80),
  dob: (v) => {
    const dob = isoDate(v, "Date of birth");
    if (dob > latestToday()) throw new Invalid("Date of birth can't be in the future");
    return dob;
  },
  uci: (v) => {
    const uci = optionalText(v, "UCI", 7);
    if (uci && !/^\d{7}$/.test(uci)) throw new Invalid("UCI must be 7 digits");
    return uci;
  },
  language: (v) => oneOf(v ?? "en", LANGUAGES, "Language"),
  service: (v) => oneOf(v, CLIENT_SERVICES, "Service"),
  city: (v) => optionalText(v, "City", 80),
  // REF-02 (D-48): the optional rest of a crisis referral.
  diagnosis: (v) => optionalText(v, "Diagnosis", 300),
  behaviors: (v) => optionalText(v, "Behaviors of concern", 2000),
  risks: (v) => [...new Set((blank(v) ? [] : Array.isArray(v) ? v : [v]).map((x) => oneOf(x, REFERRAL_RISKS, "What happened lately")))],
  living: (v) => (blank(v) ? null : oneOf(v, LIVING_SITUATIONS, "Where they live")),
  school: (v) => optionalText(v, "School or day program", 200),
  guardianName: (v) => optionalText(v, "Parent or guardian's name", 120),
  guardianRole: (v) => (blank(v) ? null : oneOf(v, GUARDIAN_ROLES, "Parent or guardian")),
  guardianPhone: (v) => optionalText(v, "Parent or guardian's phone", 40),
  interpreter: ticked,
};

/** Reads these details, each by its own rule, in this order. */
const referralDetails = (b: Record<string, unknown>, keys: (keyof ReferralDetailsInput)[]) =>
  Object.fromEntries(keys.map((k) => [k, REFERRAL_DETAILS[k](b[k])])) as Required<ReferralDetailsInput>;

const referralReason = (b: Record<string, unknown>) => requiredText(b.reason, "Reason for referral", 1, 4000);

const DETAIL_KEYS = Object.keys(REFERRAL_DETAILS) as (keyof ReferralDetailsInput)[];

export function parseReferral(raw: unknown): ReferralInput & { city: string | null } {
  const b = asBody(raw);
  const details = referralDetails(b, DETAIL_KEYS);
  return {
    ...details,
    source: oneOf(b.source, REFERRAL_SOURCES, "Source"),
    receivedAt: localTime(b.receivedAt, "Received"),
    reason: referralReason(b),
  };
}

/** PATCH /referrals/{id} (D-117): only the details sent. */
export function parseReferralDetails(raw: unknown): ReferralDetailsInput {
  const b = asBody(raw);
  const sent = DETAIL_KEYS.filter((k) => b[k] !== undefined);
  if (!sent.length) throw new Invalid("Send at least one detail to change");
  return referralDetails(b, sent);
}

/**
 * REF-01: the public form. Same rules as a logged referral, plus the
 * coordinator's email (the confirmation goes there), the city and how soon.
 */
export function parsePublicReferral(raw: unknown): PublicReferralInput {
  const b = asBody(raw);
  // The time received is the server's own, set when the row is written.
  const base = referralDetails(b, DETAIL_KEYS);
  if (!base.coordinatorEmail) throw new Invalid("Enter your work email, so we can confirm the referral");
  return { ...base, coordinatorEmail: base.coordinatorEmail.toLowerCase(), reason: referralReason(b), urgency: oneOf(b.urgency, REFERRAL_URGENCIES, "How soon") };
}

/** Whoever does the next step; blank: anyone in the office. */
const nextStaff = (v: unknown) => (blank(v) ? null : id(v, "Who does it"));

/** REF-05, D-117: a contact, how it went, and what comes next. */
export function parseReferralContact(raw: unknown): ReferralContactInput {
  const b = asBody(raw);
  if (typeof b.reached !== "boolean") throw new Invalid("Say if you talked with them");
  const next = asBody(b.next);
  return {
    who: oneOf(b.who, REFERRAL_CONTACT_WHO, "Who"),
    how: oneOf(b.how, REFERRAL_CONTACT_HOWS, "How"),
    reached: b.reached,
    note: optionalText(b.note, "Note", 1000) ?? "",
    next: { step: oneOf(next.step, REFERRAL_CONTACT_STEPS, "Next step"), on: isoDate(next.on, "Next step date"), staffId: nextStaff(next.staffId) },
  };
}

/** A reason from a list, and the note that "other" needs. */
function why<R extends string>(b: Record<string, unknown>, reasons: readonly R[]): { reason: R; note: string } {
  if (blank(b.reason)) throw new Invalid("Choose a reason");
  const reason = oneOf(b.reason, reasons, "Reason");
  const note = optionalText(b.note, "Note", 1000) ?? "";
  if (reason === "other" && !note) throw new Invalid("Write the reason in the note");
  return { reason, note };
}

export function parseReferralWaitlist(raw: unknown): ReferralWaitlistInput {
  const b = asBody(raw);
  return { ...why(b, WAITLIST_REASONS), lookAgainOn: isoDate(b.lookAgainOn, "Look again on"), staffId: nextStaff(b.staffId), email: b.email === true };
}

export function parseReferralDecline(raw: unknown): ReferralDeclineInput {
  const b = asBody(raw);
  return { ...why(b, DECLINE_REASONS), email: b.email === true };
}

/** REF-06: what accepting adds to the person's details from the referral. */
export function parseReferralAccept(raw: unknown): ReferralAcceptInput {
  const b = asBody(raw);
  if (!Array.isArray(b.services) || !b.services.length) throw new Invalid("Choose at least one service");
  return {
    bcbaId: blank(b.bcbaId) ? null : id(b.bcbaId, "BCBA"),
    services: [...new Set(b.services.map((x) => oneOf(x, CLIENT_SERVICES, "Service")))],
    note: optionalText(b.note, "Note", 1000) ?? "",
    sameAs: blank(b.sameAs) ? null : id(b.sameAs, "The individual"),
    task: optionalText(b.task, "Task", TASK_MAX.title),
    email: b.email === true,
  };
}

/** D-117: who to look for on file. */
export function parseSamePerson(raw: unknown): SamePersonInput {
  const b = asBody(raw);
  const { firstName, lastName, dob, uci } = referralDetails(b, ["firstName", "lastName", "dob", "uci"]);
  return { firstName, lastName, dob, uci };
}

/** BILL-05: the day the worksheet was entered in eBilling. */
export function parseInvoiceEnter(raw: unknown): InvoiceEnterInput {
  return { enteredOn: isoDate(asBody(raw).enteredOn, "Date entered") };
}

const MAX_PAYMENT_CENTS = 100_000_000_00;

/** BILL-06: a payment from a Regional Center, in cents. */
export function parsePayment(raw: unknown): PaymentInput {
  const b = asBody(raw);
  if (typeof b.paidCents !== "number" || !Number.isInteger(b.paidCents) || b.paidCents < 0 || b.paidCents > MAX_PAYMENT_CENTS) {
    throw new Invalid("Enter the amount paid, for example 12,880.00");
  }
  return { paidCents: b.paidCents, paidOn: isoDate(b.paidOn, "Date paid"), note: optionalText(b.note, "Note", 500) };
}

/** DASH-04: a monthly hour target and the month it starts. */
export function parseHourTarget(raw: unknown): HourTargetInput {
  const b = asBody(raw);
  if (typeof b.startsOn !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(b.startsOn)) throw new Invalid("Choose the month the target starts");
  if (typeof b.hours !== "number" || !Number.isFinite(b.hours) || b.hours < 0 || b.hours > 300 || Math.round(b.hours * 10) !== b.hours * 10) {
    throw new Invalid("Enter the hours a month, from 0 to 300");
  }
  return { startsOn: b.startsOn, hours: b.hours };
}

/** PLAT-07: a holiday's date and name. On PATCH only the fields sent. */
export function parseHoliday(raw: unknown, partial: boolean): Partial<HolidayInput> {
  const b = asBody(raw);
  const out: Partial<HolidayInput> = {};
  if (!partial || b.day !== undefined) out.day = isoDate(b.day, "Date");
  if (!partial || b.name !== undefined) out.name = requiredText(b.name, "Name", 1, 80);
  if (b.policy !== undefined) out.policy = oneOf(b.policy, HOLIDAY_POLICIES, "What may be booked that day");
  return out;
}

/** VISIT-01 (D-55): why a visit was missed. A note is needed with "other". */
/** DASH-05: how often a report is emailed; null stops it. */
export function parseReportSchedule(raw: unknown): ReportScheduleInput {
  const b = asBody(raw);
  return { every: b.every === null ? null : oneOf(b.every, REPORT_EMAIL_EVERY, "How often") };
}

export function parseMissed(raw: unknown): MissedInput {
  const b = asBody(raw);
  const reason = oneOf(b.reason, MISSED_REASONS, "Reason");
  const note = optionalText(b.note, "Note", 500);
  if (reason === "other" && !note) throw new Invalid("Say what happened");
  return { reason, note };
}

/** PLAT-07: the year to copy the year before's holidays into. */
export function parseHolidayYear(raw: unknown): number {
  const b = asBody(raw);
  if (typeof b.year !== "number" || !Number.isInteger(b.year) || b.year < 2000 || b.year > 2100) throw new Invalid("Choose a year");
  return b.year;
}

/** PLAT-07: the agency's rules. Only the fields sent change. */
/** The words for each rule in an error message. */
const RULE_NAMES: Record<NumberRule | "holidaysLowerTargets" | "holidayCrisisVisits" | "mileageDeductCommute" | "autoApprove" | "mileageFacilitySessions" | ConsultantAppRule | "contentBcbaPublish" | "trainingBcbaBuild", string> = {
  driveTimes: "Show drive times",
  payMiles: "Pay for miles",
  trainingBcbaBuild: "BCBAs build training courses",
  contentBcbaPublish: "BCBAs publish news and library items",
  holidaysLowerTargets: "Lower hour targets for holidays",
  holidayCrisisVisits: "Allow crisis visits on holidays",
  mileageFacilitySessions: "Pay the drive to facility sessions",
  mileageDeductCommute: "Take off the usual commute",
  autoApprove: "Approve automatically",
  mileageFlagPercent: "The mileage edit that flags a visit (percent)",
  checkInRadiusMeters: "The check-in radius (meters)",
  gpsAccuracyMeters: "The GPS accuracy (meters)",
  scheduleWindowMinutes: "The schedule window (minutes)",
  clockSkewMinutes: "The clock difference (minutes)",
  reviewFirstVisits: "The first visits to review",
  submitOverdueHours: "The hours before a visit not submitted is late",
};

/** PLAT-07: agency rules from any settings page. Only the rules sent change. */
export function parseRules(raw: unknown): Partial<AgencyRules> {
  const b = asBody(raw);
  const out: Record<string, unknown> = {};
  for (const key of ["holidaysLowerTargets", "holidayCrisisVisits", "mileageDeductCommute", "autoApprove", "mileageFacilitySessions", ...CONSULTANT_APP_RULES, "contentBcbaPublish", "trainingBcbaBuild"] as const) {
    if (b[key] === undefined) continue;
    if (typeof b[key] !== "boolean") throw new Invalid(`${RULE_NAMES[key]} must be on or off`);
    out[key] = b[key];
  }
  if (b.mileageStart !== undefined) {
    if (!MILEAGE_STARTS.includes(b.mileageStart as MileageStart)) throw new Invalid("Choose where the first trip starts");
    out.mileageStart = b.mileageStart;
  }
  if (b.payrollLayout !== undefined) out.payrollLayout = oneOf(b.payrollLayout, PAYROLL_LAYOUTS, "Payroll file layout");
  for (const [key, label] of [["payrollMileageCode", "The mileage earning code"], ["payrollExpenseCode", "The expenses earning code"]] as const) {
    const typed = b[key];
    if (typed === undefined) continue;
    const code = typeof typed === "string" ? typed.trim() : "";
    if (!EARNING_CODE.test(code)) throw new Invalid(`${label} must be 1 to 20 letters, digits, dashes or underscores`);
    out[key] = code;
  }
  for (const key of Object.keys(RULE_RANGES) as NumberRule[]) {
    const n = b[key];
    if (n === undefined) continue;
    const [min, max] = RULE_RANGES[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) throw new Invalid(`${RULE_NAMES[key]} must be a whole number from ${min.toLocaleString("en-US")} to ${max.toLocaleString("en-US")}`);
    out[key] = n;
  }
  if (!Object.keys(out).length) throw new Invalid("Send a rule to change");
  return out as Partial<AgencyRules>;
}

const RETENTION_NAMES: Record<keyof RetentionRules, string> = {
  years: "The years records are kept after discharge",
  minorAge: "The age a minor's records are kept until",
};

/** Q-14: how long records are kept. Only the fields sent change. */
export function parseRetention(raw: unknown): Partial<RetentionRules> {
  const b = asBody(raw);
  const out: Partial<RetentionRules> = {};
  for (const key of Object.keys(RETENTION_RANGES) as (keyof RetentionRules)[]) {
    const n = b[key];
    if (n === undefined) continue;
    const [min, max] = RETENTION_RANGES[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) throw new Invalid(`${RETENTION_NAMES[key]} must be a whole number from ${min} to ${max}`);
    out[key] = n;
  }
  if (!Object.keys(out).length) throw new Invalid("Send a rule to change");
  return out;
}

/** Q-14: why a client's records are kept past their date. */
export function parseRecordsHold(raw: unknown): string {
  const reason = optionalText(asBody(raw).reason, "Reason", 300);
  if (!reason) throw new Invalid("Say why the records are kept");
  return reason;
}

/** PLAT-07: the agency's own details. A blank field clears it. */
export function parseProfile(raw: unknown): Partial<AgencyProfile> {
  const b = asBody(raw);
  const out: Partial<AgencyProfile> = {};
  if (b.legalName !== undefined) out.legalName = optionalText(b.legalName, "Legal name", 200);
  if (b.mainPhone !== undefined) out.mainPhone = optionalText(b.mainPhone, "Main phone", 40);
  if (b.mailingAddress !== undefined) out.mailingAddress = optionalText(b.mailingAddress, "Mailing address", 200);
  if (b.referralEmail !== undefined) {
    out.referralEmail = optionalText(b.referralEmail, "Referral email", 200)?.toLowerCase() ?? null;
    if (out.referralEmail && !EMAIL.test(out.referralEmail)) throw new Invalid("Referral email is not an email address");
  }
  if (!Object.keys(out).length) throw new Invalid("Send a detail to change");
  return out;
}

/** PLAT-07: the name people see, the crisis line, the time zone and the default language. */
export function parseAgencySetup(raw: unknown): AgencySetupInput {
  const b = asBody(raw);
  const timeZone = AGENCY_TIME_ZONES.find((z) => z === b.timeZone);
  if (!timeZone) throw new Invalid("Choose a time zone");
  if (b.defaultLanguage !== "en" && b.defaultLanguage !== "es") throw new Invalid("Choose English or Spanish");
  const crisisLine = optionalText(b.crisisLine, "Crisis line", 40);
  // CLIENT-04: the number prints on every client's card, so it must be one people can dial.
  if (crisisLine !== null && !isDialablePhone(crisisLine)) throw new Invalid("Type a crisis line number people can dial, such as (559) 555-0100");
  return {
    displayName: requiredText(b.displayName, "Name people see", 1, 120),
    crisisLine,
    timeZone,
    defaultLanguage: b.defaultLanguage,
  };
}

function pageUrl(v: unknown, label: string): string | null {
  const url = optionalText(v, label, 300);
  if (url === null) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Invalid(`${label} is not a web address`);
  }
  if (parsed.protocol !== "https:") throw new Invalid(`${label} must start with https://`);
  return parsed.toString();
}

/** TEN-03: the short name, support contact and the privacy and terms pages. A blank value clears it. */
export function parseBrandingContact(raw: unknown): BrandingContactInput {
  const b = asBody(raw);
  const supportEmail = optionalText(b.supportEmail, "Support email", 200)?.toLowerCase() ?? null;
  if (supportEmail && !EMAIL.test(supportEmail)) throw new Invalid("Support email is not an email address");
  return {
    shortName: optionalText(b.shortName, "Short name", 30),
    supportEmail,
    supportPhone: optionalText(b.supportPhone, "Support phone", 40),
    privacyUrl: pageUrl(b.privacyUrl, "Privacy page"),
    termsUrl: pageUrl(b.termsUrl, "Terms page"),
  };
}

/** PLAT-01, TEN-03 (D-60): the sign-in panel's logo height and line. A blank height keeps the standard size; both lines or neither. */
export function parseBrandingSignIn(raw: unknown): BrandingSignInInput {
  const b = asBody(raw);
  const { min, max } = SIGN_IN_LOGO_HEIGHT;
  let logoHeight: number | null = null;
  if (b.logoHeight !== null && b.logoHeight !== undefined && b.logoHeight !== "") {
    const n = typeof b.logoHeight === "number" ? b.logoHeight : typeof b.logoHeight === "string" ? Number(b.logoHeight.trim()) : NaN;
    if (!Number.isInteger(n) || n < min || n > max) throw new Invalid(`Logo height must be a whole number from ${min} to ${max} pixels`);
    logoHeight = n;
  }
  return { logoHeight, line: b.line === null || b.line === undefined ? null : localText(b.line, "Line", SIGN_IN_LINE_MAX) };
}

/** "#rrggbb" in lower case from "#rgb" or "#rrggbb", or null when blank. */
function hexColor(v: unknown, label: string): string | null {
  const text = optionalText(v, label, 7);
  if (text === null) return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (!m) throw new Invalid(`${label} must be a colour like #223f99`);
  const h = m[1]!.toLowerCase();
  return `#${h.length === 3 ? [...h].map((c) => c + c).join("") : h}`;
}

/** TEN-03: the primary and accent colours, and the text colour that reads on the primary. */
export function parseBrandingColors(raw: unknown): BrandingColorsInput & { primaryContent: string } {
  const b = asBody(raw);
  const primary = hexColor(b.primary, "Primary colour");
  if (!primary) throw new Invalid("Enter the primary colour");
  const [primaryContent, ratio] = ON_PRIMARY_TEXT.map((text) => [text, contrastRatio(primary, text) ?? 0] as const).sort((x, y) => y[1] - x[1])[0]!;
  if (ratio < TEXT_CONTRAST_MIN) throw new Invalid(`Text on this primary colour does not read well (${ratio}:1). Pick a darker or lighter colour`);
  return { primary, primaryContent, accent: hexColor(b.accent, "Accent colour") };
}

/** TEN-04: the agency's own names for sidebar pages. Both blank goes back to the standard word; one alone is refused. */
export function parseBrandingWords(raw: unknown): BrandingWordsInput {
  const b = asBody(raw);
  if (typeof b.words !== "object" || b.words === null || Array.isArray(b.words)) throw new Invalid("Send the words as { key: { en, es } }");
  const words: BrandingWordsInput["words"] = {};
  for (const [key, value] of Object.entries(b.words as Body)) {
    if (!(TERM_KEYS as readonly string[]).includes(key)) throw new Invalid(`"${key}" is not a page an agency can rename`);
    const text = localText(value, `Name for ${navStrings.en[key as (typeof TERM_KEYS)[number]]}`, TERM_MAX);
    if (text) words[key] = text;
  }
  return { words };
}

/** WEB-07: words the public reads, in English and Spanish. Both blank clears them; one alone is refused. */
function localText(raw: unknown, label: string, max: number): LocalText | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Invalid(`Send the ${label.toLowerCase()} as { en, es }`);
  const b = raw as Body;
  const en = optionalText(b.en, `${label} in English`, max);
  const es = optionalText(b.es, `${label} in Spanish`, max);
  if (!en && !es) return null;
  if (!en || !es) throw new Invalid(`Enter the ${label.toLowerCase()} in English and in Spanish, or clear both`);
  return { en, es };
}

/** WEB-07: the website footer's own details. A blank field clears it. */
export function parseWebsite(raw: unknown): Partial<Omit<WebsiteSettings, "images" | "team" | "blocks" | "roles" | "serviceZips" | "services" | "about" | "testimonials">> {
  const b = asBody(raw);
  const out: Partial<Omit<WebsiteSettings, "images" | "team" | "blocks" | "roles" | "serviceZips" | "services" | "about" | "testimonials">> = {};
  if (b.publicEmail !== undefined) {
    out.publicEmail = optionalText(b.publicEmail, "Public email", 200)?.toLowerCase() ?? null;
    if (out.publicEmail && !EMAIL.test(out.publicEmail)) throw new Invalid("Public email is not an email address");
  }
  if (b.phoneHours !== undefined) out.phoneHours = b.phoneHours === null ? null : localText(b.phoneHours, "Phone hours", 80);
  if (b.tagline !== undefined) out.tagline = b.tagline === null ? null : localText(b.tagline, "Tagline", 240);
  if (b.bcbaCertificate !== undefined) out.bcbaCertificate = optionalText(b.bcbaCertificate, "BCBA certificate number", 20);
  if (!Object.keys(out).length) throw new Invalid("Send a detail to change");
  return out;
}

/** WEB-12: the ZIP codes served, as a list or as text split by spaces, commas or lines. Sorted, without repeats. */
export function parseServiceZips(raw: unknown): string[] {
  const v = asBody(raw).serviceZips;
  const items = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,;]+/) : null;
  if (!items) throw new Invalid("Send the ZIP codes as a list");
  const zips = [...new Set(items.map((z) => String(z).trim()).filter(Boolean))].sort();
  const bad = zips.find((z) => !/^(\d{3}|\d{5})$/.test(z));
  if (bad) throw new Invalid(`"${bad.slice(0, 12)}" is not a ZIP code. Use 5 digits, or the first 3 for every ZIP that starts with them`);
  if (zips.length > MAX_SERVICE_ZIPS) throw new Invalid(`List ${MAX_SERVICE_ZIPS} ZIP codes at most. Use 3-digit starts to cover more`);
  return zips;
}

/** EXP-04: a rate per mile in thousandths of a dollar, and the day it starts. */
export function parseMileageRate(raw: unknown): { rateMills: number; effectiveFrom: string } {
  const b = asBody(raw);
  const m = b.rateMills;
  if (typeof m !== "number" || !Number.isInteger(m) || m <= 0 || m > 5000) throw new Invalid("Enter the rate per mile in dollars, for example 0.725");
  return { rateMills: m, effectiveFrom: isoDate(b.effectiveFrom, "Start date") };
}

/** VISIT-07: a note template's name and fields; a first template also names its service. */
export function parseNoteTemplate(raw: unknown, creating: boolean): NoteTemplateInput {
  const b = asBody(raw);
  const out: NoteTemplateInput = { name: requiredText(b.name, "Template name", 1, NOTE_TEMPLATE_LIMITS.name), fields: [] };
  if (creating) {
    if (!CLIENT_SERVICES.includes(b.service as ClientService)) throw new Invalid("Choose the service this template is for");
    out.service = b.service as ClientService;
  }
  try {
    out.fields = cleanNoteFields(b.fields);
  } catch (e) {
    throw new Invalid((e as Error).message);
  }
  return out;
}

/** VISIT-28: PUT /settings/service-log-templates/:service. */
export const parseServiceLogTemplate = (raw: unknown): ServiceLogTemplateInput => ({ fields: orInvalid(() => cleanLogFields(asBody(raw).fields)) });

/**
 * CLIENT-03: a plan template's name, Spanish name, sections, signers and review
 * months; a first template also names its type. The route checks the sections
 * again against the template as it is, so a section keeps its kind.
 */
export function parsePlanTemplate(raw: unknown, creating: boolean): PlanTemplateInput {
  const b = asBody(raw);
  const out: PlanTemplateInput = {
    name: requiredText(b.name, "Template name", 1, PLAN_TEMPLATE_LIMITS.name),
    nameEs: optionalText(b.nameEs, "Spanish name", PLAN_TEMPLATE_LIMITS.name),
    sections: [],
    signerRoles: [],
    reviewMonths: null,
  };
  if (creating) out.type = oneOf(b.type, PLAN_TYPES, "Plan type");
  if (b.reviewMonths !== null && b.reviewMonths !== undefined) {
    const m = b.reviewMonths;
    if (!Number.isInteger(m) || (m as number) < 1 || (m as number) > PLAN_TEMPLATE_LIMITS.reviewMonths)
      throw new Invalid(`Review every 1 to ${PLAN_TEMPLATE_LIMITS.reviewMonths} months, or leave it blank for never`);
    out.reviewMonths = m as number;
  }
  try {
    out.sections = cleanPlanSections(b.sections);
    out.signerRoles = cleanSignerRoles(b.signerRoles);
  } catch (e) {
    throw new Invalid((e as Error).message);
  }
  return out;
}

/** CLIENT-05: a place on a client's team. */
export function parseTeamMember(raw: unknown): TeamMemberInput {
  const b = asBody(raw);
  return {
    staffId: id(b.staffId, "staff member"),
    role: oneOf(b.role, CASE_ROLES, "Role on the case"),
    note: optionalText(b.note, "What they do", 120) ?? "",
  };
}

export const PHONE = /^\+?[0-9 ().-]{7,20}$/;

/** CLIENT-01: a contact. A way to reach them must have its details; a release only applies to someone who doesn't speak for the client. */
export function parseContact(raw: unknown): ContactInput {
  const b = asBody(raw);
  const relationship = oneOf(b.relationship, CONTACT_RELATIONSHIPS, "Relationship");
  const phone = optionalText(b.phone, "Phone", 20);
  if (phone && !PHONE.test(phone)) throw new Invalid("Phone must be a phone number, for example (559) 555-0142");
  const email = optionalText(b.email, "Email", 254);
  if (email && !EMAIL.test(email)) throw new Invalid("Email is not an email address");
  if (!phone && !email) throw new Invalid("Enter a phone number or an email address");
  if (!Array.isArray(b.contactBy)) throw new Invalid("Choose how they may be reached");
  const contactBy = [...new Set(b.contactBy.map((m) => oneOf(m, CONTACT_METHODS, "How to reach them")))];
  if (!phone && (contactBy.includes("text") || contactBy.includes("call"))) throw new Invalid("Texts and calls need a phone number");
  if (!email && contactBy.includes("email")) throw new Invalid("Email needs an email address");
  const speaksForClient = LEGAL_REPRESENTATIVES.includes(relationship);
  const release = b.releaseExpiresOn === null || b.releaseExpiresOn === undefined || b.releaseExpiresOn === "" ? null : isoDate(b.releaseExpiresOn, "Release end date");
  return {
    name: requiredText(b.name, "Name", 1, 120),
    relationship,
    detail: optionalText(b.detail, "Who they are", 120) ?? "",
    phone,
    email,
    language: b.language === undefined ? "en" : oneOf(b.language, LANGUAGES, "Language"),
    contactBy,
    releaseExpiresOn: speaksForClient ? null : release,
    houseManager: houseManagerOf(b.houseManager, relationship),
  };
}

const ICD10 = /^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$/;

/** CLIENT-09: a diagnosis in words, with its ICD-10 code and day when they are known. */
export function parseDiagnosis(raw: unknown): DiagnosisInput {
  const b = asBody(raw);
  const code = optionalText(b.code, "ICD-10 code", 8)?.toUpperCase() ?? null;
  if (code && !ICD10.test(code)) throw new Invalid("Enter the ICD-10 code as on the report, for example F84.0");
  const diagnosedOn = optionalText(b.diagnosedOn, "Date diagnosed", 10);
  if (diagnosedOn && isoDate(diagnosedOn, "Date diagnosed") > latestToday()) throw new Invalid("Date diagnosed can't be in the future");
  return { name: requiredText(b.name, "Diagnosis", 1, DIAGNOSIS_NAME_MAX), code, diagnosedOn };
}

/** VISIT-18: the office assigns one person to one place. */
export function parsePlaceAssignment(raw: unknown): PlaceAssignmentInput {
  const b = asBody(raw);
  return { kind: oneOf(b.kind, PLACE_KINDS, "Kind of place"), placeId: id(b.placeId, "place"), staffId: id(b.staffId, "person") };
}

/** PORTAL-04: only a facility contact can be a house manager. */
function houseManagerOf(raw: unknown, relationship: ContactInput["relationship"]): boolean {
  if (raw === undefined || raw === null || raw === false) return false;
  if (raw !== true) throw new Invalid("House manager must be true or false");
  if (relationship !== "facility") throw new Invalid("Only a facility contact can be a house manager");
  return true;
}

const US_STATE = /^[A-Z]{2}$/;
const ZIP = /^[0-9]{5}(-[0-9]{4})?$/;

/** BILL-07: a private-pay customer. Creating needs a name; a change sends only what changes. */
export function parseCustomer(raw: unknown, creating: boolean): CustomerInput {
  const b = asBody(raw);
  const out: CustomerInput = {};
  if (creating || b.name !== undefined) out.name = requiredText(b.name, "Name", 1, 200);
  if (b.contactName !== undefined) out.contactName = optionalText(b.contactName, "Contact", 200);
  if (b.email !== undefined) {
    out.email = optionalText(b.email, "Invoice email", 254);
    if (out.email && !EMAIL.test(out.email)) throw new Invalid("Invoice email is not an email address");
  }
  if (b.phone !== undefined) {
    out.phone = optionalText(b.phone, "Phone", 20);
    if (out.phone && !PHONE.test(out.phone)) throw new Invalid("Phone must be a phone number, for example (559) 555-0142");
  }
  if (b.addressLine !== undefined) out.addressLine = optionalText(b.addressLine, "Street address", 200);
  if (b.city !== undefined) out.city = optionalText(b.city, "City", 100);
  if (b.state !== undefined) {
    out.state = optionalText(b.state, "State", 2)?.toUpperCase() ?? null;
    if (out.state && !US_STATE.test(out.state)) throw new Invalid("State must be two letters, for example CA");
  }
  if (b.zip !== undefined) {
    out.zip = optionalText(b.zip, "ZIP code", 10);
    if (out.zip && !ZIP.test(out.zip)) throw new Invalid("ZIP code must be 5 digits, for example 93701");
  }
  if (b.termsDays !== undefined) {
    if (typeof b.termsDays !== "number" || !Number.isInteger(b.termsDays) || b.termsDays < 0 || b.termsDays > 120) {
      throw new Invalid("Days to pay must be a whole number from 0 to 120");
    }
    out.termsDays = b.termsDays;
  }
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    out.active = b.active;
  }
  return out;
}

/** BILL-07 (D-110): a new customer, with the place it pays for and its first rates. A place brings its own name. */
export function parseNewCustomer(raw: unknown): NewCustomerInput {
  const b = asBody(raw);
  const facilityId = b.facilityId === undefined || b.facilityId === null ? undefined : id(b.facilityId, "place");
  if (b.rates !== undefined && !Array.isArray(b.rates)) throw new Invalid("Rates must be a list");
  const rates = ((b.rates ?? []) as unknown[]).map((x) => {
    const r = asBody(x);
    return { service: oneOf(r.service, PRIVATE_PAY_SERVICES, "Service"), unit: oneOf(r.unit, PRIVATE_PAY_UNITS, "Billed by"), rateCents: rateCents(r.rateCents) };
  });
  if (new Set(rates.map((r) => r.service)).size < rates.length) throw new Invalid("Each service has one first rate");
  return { ...parseCustomer(raw, !facilityId), ...(facilityId ? { facilityId } : {}), rates };
}

/** BILL-07: a customer's rate for a service from a day on. */
export function parseCustomerRate(raw: unknown): CustomerRateInput {
  const b = asBody(raw);
  return {
    service: oneOf(b.service, PRIVATE_PAY_SERVICES, "Service"),
    unit: oneOf(b.unit, PRIVATE_PAY_UNITS, "Billed by"),
    rateCents: rateCents(b.rateCents),
    effectiveFrom: isoDate(b.effectiveFrom, "Starts"),
  };
}

/** VISIT-10: a facility. Its address is required, because check-in there is checked against it. */
export function parseFacility(raw: unknown, creating: boolean): FacilityInput {
  const b = asBody(raw);
  const out: FacilityInput = {};
  if (creating || b.name !== undefined) out.name = requiredText(b.name, "Name", 1, 200);
  if (creating || b.type !== undefined) out.type = oneOf(b.type, FACILITY_TYPES, "Kind of place");
  if (creating || b.addressLine !== undefined) out.addressLine = requiredText(b.addressLine, "Street address", 1, 200);
  if (creating || b.city !== undefined) out.city = requiredText(b.city, "City", 1, 100);
  if (creating || b.zip !== undefined) {
    out.zip = requiredText(b.zip, "ZIP code", 5, 10);
    if (!ZIP.test(out.zip)) throw new Invalid("ZIP code must be 5 digits, for example 93701");
  }
  if (b.phone !== undefined) {
    out.phone = optionalText(b.phone, "Phone", 20);
    if (out.phone && !PHONE.test(out.phone)) throw new Invalid("Phone must be a phone number, for example (559) 555-0142");
  }
  if (b.radiusMeters !== undefined && b.radiusMeters !== null && b.radiusMeters !== "") {
    if (typeof b.radiusMeters !== "number" || !Number.isInteger(b.radiusMeters) || b.radiusMeters < 25 || b.radiusMeters > 1000) {
      throw new Invalid("Check-in distance must be a whole number of meters from 25 to 1,000");
    }
    out.radiusMeters = b.radiusMeters;
  } else if (b.radiusMeters !== undefined) out.radiusMeters = null;
  if (b.customerId !== undefined) out.customerId = b.customerId === null || b.customerId === "" ? null : id(b.customerId, "Billed to");
  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") throw new Invalid("Active must be true or false");
    out.active = b.active;
  }
  return out;
}

/** VISIT-17 (D-111): a new place, and its own customer record when it pays for itself. */
export function parseNewFacility(raw: unknown): NewFacilityInput {
  const out = parseFacility(raw, true);
  const { payer } = asBody(raw);
  if (payer === undefined || payer === null) return out;
  if (out.customerId) throw new Invalid("Choose one payer: this partner or another customer");
  const { contactName = null, email = null } = parseCustomer(payer, false);
  return { ...out, payer: { contactName, email } };
}

/** BILL-07: a new draft invoice. */
const MAX_SESSIONS = 100;

export function parsePrivateInvoice(raw: unknown): PrivateInvoiceInput & { sessionIds: string[] } {
  const b = asBody(raw);
  const given: unknown[] = Array.isArray(b.sessionIds) ? b.sessionIds : [];
  if (given.length > MAX_SESSIONS) throw new Invalid("Bill at most 100 sessions at a time");
  return { customerId: id(b.customerId, "Customer"), memo: optionalText(b.memo, "What it is for", 200), sessionIds: [...new Set(given.map((x) => id(x, "Session")))] };
}

/** BILL-07 (D-109): one payment on an invoice. */
export function parsePrivatePayment(raw: unknown): PrivatePaymentInput {
  const b = asBody(raw);
  if (typeof b.amountCents !== "number" || !Number.isInteger(b.amountCents) || b.amountCents <= 0 || b.amountCents > MAX_PAYMENT_CENTS) {
    throw new Invalid("Enter the amount of this payment, more than 0, for example 150.00");
  }
  return { amountCents: b.amountCents, paidOn: isoDate(b.paidOn, "Date paid"), note: optionalText(b.note, "Note", 500) };
}

/** BILL-07: a line of work. Quantity is hours or sessions, to two decimals. */
export function parsePrivateInvoiceLine(raw: unknown): PrivateInvoiceLineInput {
  const b = asBody(raw);
  if (typeof b.quantity !== "number" || !Number.isFinite(b.quantity) || b.quantity <= 0 || b.quantity > 1000 || Math.round(b.quantity * 100) !== b.quantity * 100) {
    throw new Invalid("Quantity must be more than 0 and at most 1,000, to two decimals, for example 1.5");
  }
  return {
    day: isoDate(b.day, "Date"),
    service: oneOf(b.service, PRIVATE_PAY_SERVICES, "Service"),
    description: requiredText(b.description, "Description", 1, 300),
    quantity: b.quantity,
  };
}

/** BILL-07: the invoice date, and whether to email it now. */
export function parsePrivateInvoiceIssue(raw: unknown): PrivateInvoiceIssueInput {
  const b = asBody(raw);
  if (typeof b.email !== "boolean") throw new Invalid("Say whether to email the invoice");
  return { issuedOn: isoDate(b.issuedOn, "Invoice date"), email: b.email };
}

/** BILL-07: why an issued invoice is void. */
export function parsePrivateInvoiceVoid(raw: unknown): PrivateInvoiceVoidInput {
  return { reason: requiredText(asBody(raw).reason, "Reason", 1, 500) };
}

export interface SessionChanges {
  facilityId?: string;
  staffId?: string;
  service?: PrivatePayService;
  topic?: string | null;
  day?: string;
  start?: string;
  end?: string;
  cancelReason?: string;
  acknowledge?: boolean;
}

/** VISIT-10: a facility session to book, move or cancel. The topic never names a person. */
export function parseSession(raw: unknown, creating: boolean): SessionChanges {
  const b = asBody(raw);
  if (!creating && b.status !== undefined) {
    if (b.status !== "cancelled") throw new Invalid("A session's status can only be changed to cancelled here");
    return { cancelReason: requiredText(b.cancelReason, "Reason", 1, 500) };
  }
  const out: SessionChanges = {};
  if (creating || b.facilityId !== undefined) out.facilityId = id(b.facilityId, "facility");
  if (creating || b.staffId !== undefined) out.staffId = id(b.staffId, "staff member");
  if (creating || b.service !== undefined) out.service = oneOf(b.service, PRIVATE_PAY_SERVICES, "Service");
  if (b.topic !== undefined) out.topic = optionalText(b.topic, "Topic", 200);
  if (creating || b.day !== undefined) out.day = isoDate(b.day, "Date");
  if (creating || b.start !== undefined) out.start = clock(b.start, "Start time");
  if (creating || b.end !== undefined) out.end = clock(b.end, "End time");
  if (out.start && out.end && out.end <= out.start) throw new Invalid("The end time must be after the start time");
  if (!creating && Object.keys(out).length === 0) throw new Invalid("Send at least one change");
  if (b.acknowledge === true) out.acknowledge = true;
  return out;
}

/** VISIT-10 (D-111): the office says a session took place, and when. */
export function parseSessionHeld(raw: unknown): SessionHeldInput {
  const b = asBody(raw);
  const out = { day: isoDate(b.day, "Date"), start: clock(b.start, "Start time"), end: clock(b.end, "End time"), note: requiredText(b.note, "How you know", 1, 500) };
  if (out.end <= out.start) throw new Invalid("The end time must be after the start time");
  return out;
}

/** WEB-09: a person's public title, in both languages, and their place on the website. */
export function parseWebsiteTeam(raw: unknown): WebsiteTeamInput {
  const b = asBody(raw);
  const title = localText(b.title, "Public title", 80);
  if (!title) throw new Invalid("Enter the public title in English and in Spanish");
  const position = b.position === undefined ? 1 : b.position;
  if (typeof position !== "number" || !Number.isInteger(position) || position < 1 || position > 99) throw new Invalid("The place on the website is a whole number from 1 to 99");
  return { title, position };
}

/** WEB-13: one service on the services page. Every text in both languages, or cleared. */
export function parseWebsiteService(kind: ClientService, raw: unknown): WebsiteServiceInput {
  const b = asBody(raw);
  const privatePay = b.privatePay ?? false;
  if (typeof privatePay !== "boolean") throw new Invalid("Send privatePay as true or false");
  if (privatePay && !(PRIVATE_PAY_SERVICES as readonly string[]).includes(kind)) throw new Invalid("Only consulting and training can be offered privately");
  const summary = b.summary === null || b.summary === undefined ? null : localText(b.summary, "Summary", SERVICE_SUMMARY_MAX);
  const body = b.body === null || b.body === undefined ? null : localText(b.body, "Description", SERVICE_BODY_MAX);
  const rawSteps = b.steps ?? [];
  if (!Array.isArray(rawSteps)) throw new Invalid("Send the steps as a list");
  // A step left blank in both languages is dropped, so the form can send every row.
  const steps = rawSteps.flatMap((s, i) => {
    const step = localText(s, `Step ${i + 1}`, SERVICE_STEP_MAX);
    return step ? [step] : [];
  });
  if (steps.length > MAX_SERVICE_STEPS) throw new Invalid(`Enter ${MAX_SERVICE_STEPS} steps at most`);
  return { privatePay, summary, body, steps };
}

/** WEB-14: values or ways the agency is different. A point blank in every field is dropped, so the form can send every row. */
function parsePoints(raw: unknown, label: string, one: string): WebsitePoint[] {
  if (!Array.isArray(raw)) throw new Invalid(`Send the ${label} as a list`);
  const points = raw.flatMap((p, i): WebsitePoint[] => {
    const b = asBody(p);
    const title = b.title === null || b.title === undefined ? null : localText(b.title, `Title ${i + 1}`, POINT_TITLE_MAX);
    const body = b.body === null || b.body === undefined ? null : localText(b.body, `Text ${i + 1}`, POINT_BODY_MAX);
    if (!title && !body) return [];
    if (!title) throw new Invalid(`Enter a title for ${one} ${i + 1}, or clear its text`);
    return [{ title, body }];
  });
  if (points.length > MAX_POINTS) throw new Invalid(`Enter ${MAX_POINTS} ${label} at most`);
  return points;
}

/** WEB-14: a change to the about page. Every text in both languages, or cleared. */
export function parseWebsiteAbout(raw: unknown): WebsiteAboutInput {
  const b = asBody(raw);
  const text = (v: unknown, label: string, max: number) => (v === null ? null : localText(v, label, max));
  const out: WebsiteAboutInput = {};
  if (b.intro !== undefined) out.intro = text(b.intro, "Line under the heading", ABOUT_INTRO_MAX);
  if (b.story !== undefined) out.story = text(b.story, "Story", ABOUT_STORY_MAX);
  if (b.mission !== undefined) out.mission = text(b.mission, "Mission", ABOUT_MISSION_MAX);
  if (b.values !== undefined) out.values = parsePoints(b.values, "values", "value");
  if (b.different !== undefined) out.different = parsePoints(b.different, "differences", "difference");
  if (!Object.keys(out).length) throw new Invalid("Send a part of the about page to change");
  return out;
}

/**
 * WEB-15: a quote, or a change to one. A new quote needs consent: true, the
 * staff member's word that the person agreed in writing to show it.
 */
export function parseTestimonial(raw: unknown, patching: boolean): Partial<Omit<TestimonialInput, "consent">> {
  const b = asBody(raw);
  const out: Partial<Omit<TestimonialInput, "consent">> = {};
  if (!patching || b.quote !== undefined) {
    const quote = localText(b.quote ?? {}, "Quote", TESTIMONIAL_QUOTE_MAX);
    if (!quote) throw new Invalid("Enter the quote in English and in Spanish");
    out.quote = quote;
  }
  if (!patching || b.name !== undefined) out.name = optionalText(b.name, "Name", TESTIMONIAL_NAME_MAX);
  if (!patching || b.role !== undefined) out.role = oneOf(b.role, TESTIMONIAL_ROLES, "Who said it");
  if (!patching || b.service !== undefined) out.service = b.service === null || b.service === undefined || b.service === "" ? null : oneOf(b.service, CLIENT_SERVICES, "Service");
  if (!patching || b.position !== undefined) {
    const position = b.position ?? 1;
    if (typeof position !== "number" || !Number.isInteger(position) || position < 1 || position > 99) throw new Invalid("The place on the website is a whole number from 1 to 99");
    out.position = position;
  }
  if (b.shown !== undefined) {
    if (typeof b.shown !== "boolean") throw new Invalid("Send shown as true or false");
    out.shown = b.shown;
  }
  if (!patching) {
    if (b.consent !== true) throw new Invalid("Confirm the person agreed in writing to show their words on the website");
  }
  if (patching && !Object.keys(out).length) throw new Invalid("Send a detail to change");
  return out;
}

/** WEB-10: a change to one home page section. Only the fields the kind has; every text in both languages, or cleared. */
export function parseWebsiteBlock(kind: WebsiteBlockKind, raw: unknown): WebsiteBlockInput {
  const b = asBody(raw);
  const has = BLOCK_FIELDS[kind];
  const out: WebsiteBlockInput = {};
  if (b.enabled !== undefined) {
    if (typeof b.enabled !== "boolean") throw new Invalid("Send enabled as true or false");
    if (kind === "hero" && !b.enabled) throw new Invalid("The top of the page is always shown");
    out.enabled = b.enabled;
  }
  if (b.title !== undefined) {
    if (!has.title) throw new Invalid("This section has no heading to change");
    out.title = b.title === null ? null : localText(b.title, "Heading", BLOCK_TITLE_MAX);
  }
  if (b.body !== undefined) {
    if (!has.body) throw new Invalid("This section has no text to change");
    out.body = b.body === null ? null : localText(b.body, "Text", BLOCK_BODY_MAX);
  }
  if (b.facts !== undefined) {
    if (!has.facts) throw new Invalid("Only the facts strip has facts");
    if (!Array.isArray(b.facts)) throw new Invalid("Send the facts as a list");
    if (b.facts.length > MAX_FACTS) throw new Invalid(`Enter ${MAX_FACTS} facts at most`);
    out.facts = b.facts.map((f, i): WebsiteFact => {
      const fb = asBody(f);
      const value = localText(fb.value, `Fact ${i + 1}`, FACT_VALUE_MAX);
      const label = localText(fb.label, `Fact ${i + 1} line under it`, FACT_LABEL_MAX);
      if (!value || !label) throw new Invalid(`Enter fact ${i + 1} and the line under it, in English and in Spanish`);
      return { value, label };
    });
  }
  if (b.audiences !== undefined) {
    if (!has.audiences) throw new Invalid("Only the \"Who are you\" section has audiences");
    if (!Array.isArray(b.audiences)) throw new Invalid("Send the audiences as a list");
    const seen = new Set<string>();
    out.audiences = b.audiences.flatMap((a): AudienceText[] => {
      const ab = asBody(a);
      const audience = AUDIENCES.find((x) => x === ab.audience);
      if (!audience || seen.has(audience)) throw new Invalid("Each audience once: coordinator, family or program");
      seen.add(audience);
      const title = ab.title === null || ab.title === undefined ? null : localText(ab.title, "Audience heading", BLOCK_TITLE_MAX);
      const body = ab.body === null || ab.body === undefined ? null : localText(ab.body, "Audience text", BLOCK_BODY_MAX);
      return title || body ? [{ audience, title, body }] : [];
    });
  }
  if (!Object.keys(out).length) throw new Invalid("Send a detail to change");
  return out;
}

/** WEB-10: the movable sections in their new order, each once. */
export function parseBlockOrder(raw: unknown): MovableBlockKind[] {
  const kinds = asBody(raw).kinds;
  if (!Array.isArray(kinds) || kinds.length !== MOVABLE_BLOCKS.length || new Set(kinds).size !== kinds.length || !kinds.every((k) => (MOVABLE_BLOCKS as readonly unknown[]).includes(k))) {
    throw new Invalid(`Send every section once, in order: ${MOVABLE_BLOCKS.join(", ")}`);
  }
  return kinds as MovableBlockKind[];
}

/**
 * WEB-11: a role on the careers page. A new role needs every text in both
 * languages and its schedule; a change sends only what changes.
 */
export function parseJobOpening(raw: unknown, partial: boolean): Partial<JobOpeningInput> {
  const b = asBody(raw);
  const out: Partial<JobOpeningInput> = {};
  const need = (key: string) => !partial || b[key] !== undefined;
  const required = (key: "title" | "area" | "description", label: string, max: number) => {
    const text = localText(b[key], label, max);
    if (!text) throw new Invalid(`Enter the ${label.toLowerCase()} in English and in Spanish`);
    out[key] = text;
  };
  if (need("title")) required("title", "Job title", JOB_TITLE_MAX);
  if (need("area")) required("area", "Area", JOB_AREA_MAX);
  if (need("description")) required("description", "Description", JOB_DESCRIPTION_MAX);
  if (need("schedule")) {
    const schedule = JOB_SCHEDULES.find((x) => x === b.schedule);
    if (!schedule) throw new Invalid("Choose full time, part time or per diem");
    out.schedule = schedule;
  }
  if (b.applyEmail !== undefined) {
    out.applyEmail = optionalText(b.applyEmail, "Apply email", 200)?.toLowerCase() ?? null;
    if (out.applyEmail && !EMAIL.test(out.applyEmail)) throw new Invalid("Apply email is not an email address");
  }
  if (b.applyUrl !== undefined) {
    out.applyUrl = optionalText(b.applyUrl, "Apply link", 500);
    if (out.applyUrl) {
      const url = URL.canParse(out.applyUrl) ? new URL(out.applyUrl) : null;
      if (!url || url.protocol !== "https:") throw new Invalid("The apply link starts with https://");
      out.applyUrl = url.toString();
    }
  }
  if (b.position !== undefined) {
    if (typeof b.position !== "number" || !Number.isInteger(b.position) || b.position < 1 || b.position > 99) throw new Invalid("The place on the page is a whole number from 1 to 99");
    out.position = b.position;
  }
  if (b.open !== undefined) {
    if (typeof b.open !== "boolean") throw new Invalid("Send open as true or false");
    out.open = b.open;
  }
  if (!Object.keys(out).length) throw new Invalid("Send a detail to change");
  return out;
}

/** AUTH-06: what a renewal request asks for. */
export function parseRenewalRequest(raw: unknown): RenewalRequestInput {
  const b = asBody(raw);
  const units = typeof b.units === "number" ? b.units : typeof b.units === "string" && b.units.trim() ? Number(b.units) : NaN;
  if (!Number.isFinite(units) || units <= 0 || units > 99_999) throw new Invalid("Units must be a number above 0");
  if (Math.round(units * 100) !== units * 100) throw new Invalid("Units can have at most 2 decimal places");
  const startDate = isoDate(b.startDate, "Start date");
  const endDate = isoDate(b.endDate, "End date");
  if (endDate < startDate) throw new Invalid("The end date is before the start date");
  const reason = requiredText(b.reason, "Reason", 1, RENEWAL_REASON_MAX);
  return { units, startDate, endDate, reason };
}

/** AUTH-06: the day a renewal request was sent or answered. The route checks it against the reader's today (D-26). */
export function parseRenewalDay(raw: unknown, label: string): string {
  return isoDate(asBody(raw).on, label);
}
