// Drizzle table definitions. The SQL migrations in ../migrations are the
// source of truth; these mirror them for typed queries.
import { sql } from "drizzle-orm";
import { pgSchema, primaryKey, uuid, text, boolean, jsonb, timestamp, inet, date, integer, numeric, bigint, smallint, time } from "drizzle-orm/pg-core";
import {
  CALENDAR_APPS,
  CALENDAR_PROBLEMS,
  CALENDAR_PROVIDERS,
  CALENDAR_SOURCE_KINDS,
  CALENDAR_STATES,
  CLIENT_AVAILABILITY_KINDS,
  DEFAULT_TIME_KINDS,
  DEFAULT_TIME_OFF_KINDS,
  TIME_OFF_STATUSES,
  TIME_ENTRY_STATUSES,
  TITLE_FORMS,
  REPORT_EMAIL_EVERY,
  REPORTS,
  BREAK_GLASS_ACCESS,
  HOLIDAY_POLICIES,
  STAFF_DOCUMENT_KINDS,
  CHECKLISTS,
  CHECKLIST_WHO,
  OPERATOR_EVENT_ACTIONS,
  type OperatorEventDetail,
  OPERATOR_REQUEST_KINDS,
  OPERATOR_ROLES,
  NOTIFICATION_KINDS,
  APPROVAL_DECISIONS,
  PRIVATE_INVOICE_EMAILS,
  PRIVATE_INVOICE_STATUSES,
  PRIVATE_PAY_SERVICES,
  PRIVATE_PAY_UNITS,
  CASE_ROLES,
  CONTACT_METHODS,
  CONTACT_RELATIONSHIPS,
  CRISIS_CONCERNS,
  CRISIS_OUTCOMES,
  DOCUMENT_KINDS,
  DOCUMENT_TYPES,
  FOLLOW_UP_KINDS,
  TASK_REPEATS,
  INCIDENT_KIND_DEFAULTS,
  SIR_AGENCIES,
  SIR_ANSWERS,
  SIR_HOW,
  SPECIAL_REPORT_STATES,
  REFERRAL_SOURCES,
  REFERRAL_STATUSES,
  REFERRAL_NEXT_STEPS,
  REFERRAL_EVENT_KINDS,
  REFERRAL_CONTACT_HOWS,
  REFERRAL_CONTACT_WHO,
  WAITLIST_REASONS,
  DECLINE_REASONS,
  type ReferralReason,
  REFERRAL_URGENCIES,
  REFERRAL_RISKS,
  LIVING_SITUATIONS,
  GUARDIAN_ROLES,
  AUTHORIZATION_STATUSES,
  RENEWAL_REQUEST_STATUSES,
  CHECK_IN_METHODS,
  EXPENSE_CATEGORIES,
  FACILITY_SESSION_STATUSES,
  FACILITY_TYPES,
  MANUAL_REASONS,
  TRIP_STARTS,
  CLIENT_SERVICES,
  TESTIMONIAL_ROLES,
  MESSAGE_TOPICS,
  type NoteField,
  type NoteAnswers,
  CLIENT_STATUSES,
  GOAL_CHANGE_KINDS,
  GOAL_DIRECTIONS,
  GOAL_METHODS,
  GOAL_STATUSES,
  SUPERVISION_KINDS,
  SUPERVISION_MODES,
  INVOICE_METHODS,
  LANGUAGES,
  MISSED_REASONS,
  PLAN_STATUSES,
  PLAN_TYPES,
  SERVICE_UNITS,
  SIGN_METHODS,
  SIGNER_ROLES,
  STAFF_ROLES,
  UNIT_ROUNDINGS,
  UNITS_PERIODS,
  SERVICE_LOG_PLACES,
  VISIT_LOCATIONS,
  VISIT_STATUSES,
  VISIT_VERIFICATIONS,
  WORKSHEET_GROUPINGS,
  type PlanContent,
  type PlanSectionTemplate,
  LESSON_KINDS,
  COURSE_FILE_ERRORS,
  COURSE_FILE_KINDS,
  COURSE_FILE_STATES,
  type CourseDoc,
  type LessonBody,
  type CaptionLanguage,
  type Localized,
  type QuizQuestion,
  type VisitFlag,
  CONTENT_AUDIENCES,
  CONTENT_KINDS,
  CONTENT_MEDIA_KINDS,
  type ContentBlock,
  type LocalText,
  STORED_IMAGE_SLOTS,
  WEBSITE_BLOCKS,
  JOB_SCHEDULES,
  type AudienceText,
  type WebsiteFact,
  type WebsitePoint,
  BRAND_IMAGE_TYPES,
  type SirWritten,
  PHOTO_CONSENT_FROM,
  IMPORT_KINDS,
  type ImportMap,
} from "@tendline/contracts";

export const platform = pgSchema("platform");
export const app = pgSchema("app");

export const tenants = platform.table("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  status: text("status", { enum: ["onboarding", "active", "suspended", "closed"] }).notNull().default("onboarding"),
  plan: text("plan"),
  placement: text("placement", { enum: ["shared", "dedicated"] }).notNull().default("shared"),
  databaseRef: text("database_ref"),
  /** TEN-09: set while a move copies the agency's data; its transactions are read-only until the move ends. */
  movingSince: timestamp("moving_since", { withTimezone: true }),
  defaultLanguage: text("default_language", { enum: ["en", "es"] }).notNull().default("en"),
  timeZone: text("time_zone").notNull().default("America/Los_Angeles"),
  featureFlags: jsonb("feature_flags").$type<Record<string, boolean>>().notNull().default({}),
  authOrgId: text("auth_org_id").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** 0079: the agency changed its time zone or default language on Settings: General; the import leaves them. */
  settingsEditedAt: timestamp("settings_edited_at", { withTimezone: true }),
  /** 0085, TEN-07: when the agency went live from setting up. Null when nothing recorded it. */
  wentLiveAt: timestamp("went_live_at", { withTimezone: true }),
});

export const tenantDomains = platform.table("tenant_domains", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  /** Unique per agency, and across agencies once verified (0104). */
  host: text("host").notNull(),
  kind: text("kind", { enum: ["app", "field", "portal", "website", "card"] }).notNull(),
  isPrimary: boolean("is_primary").notNull().default(false),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  certificateStatus: text("certificate_status"),
  /** TEN-02 (0104): the value of the TXT record at _tendline.<host> that proves the agency holds the address. */
  verifyToken: text("verify_token").notNull().default(sql`replace(gen_random_uuid()::text, '-', '')`),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  checkState: text("check_state", { enum: ["connected", "waiting", "wrong"] }),
  checkProblems: jsonb("check_problems").$type<{ code: string; found: string | null }[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** D-32: WizeWorks staff who run the console. Readable only while an operator acts (0045). */
export const operators = platform.table("operators", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").unique(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  roles: text("roles", { enum: OPERATOR_ROLES }).array().notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** TEN-06, TEN-10: suspend, resume and break-glass, asked by one operator and decided by another (0045). */
export const operatorRequests = platform.table("operator_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  kind: text("kind", { enum: OPERATOR_REQUEST_KINDS }).notNull(),
  reason: text("reason").notNull(),
  ticket: text("ticket"),
  access: text("access", { enum: BREAK_GLASS_ACCESS }),
  hours: integer("hours"),
  requestedBy: uuid("requested_by").notNull(),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  decision: text("decision", { enum: ["approved", "declined", "withdrawn", "expired"] }),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

/** TEN-06, TEN-10: every change an operator makes through the console. Append-only (0066). */
export const operatorEvents = platform.table("operator_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  operatorId: uuid("operator_id").notNull(),
  action: text("action", { enum: OPERATOR_EVENT_ACTIONS }).notNull(),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  detail: jsonb("detail").$type<OperatorEventDetail>().notNull().default({}),
});

/** MKT-07: a walkthrough asked for on Tendline's own website (0047). Added only through platform.add_walkthrough_request. */
export const walkthroughRequests = platform.table("walkthrough_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** MKT-07: made once by the form; the same key twice is one request. */
  requestKey: uuid("request_key").unique(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  agency: text("agency").notNull(),
  message: text("message"),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  answeredBy: uuid("answered_by"),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
});

const audit = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
};

// tenant_id defaults to the transaction's tenant (app.current_tenant_id()), so
// inserts omit it. Row-level security rejects any other value.
const tenantId = () => uuid("tenant_id").notNull().default(sql`app.current_tenant_id()`);

export const regionalCenters = app.table("regional_centers", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  ebillingNotes: text("ebilling_notes"),
  counties: text("counties").array().notNull().default(sql`'{}'`),
  invoiceMethod: text("invoice_method", { enum: INVOICE_METHODS }).notNull().default("ebilling"),
  worksheetGrouping: text("worksheet_grouping", { enum: WORKSHEET_GROUPINGS })
    .notNull()
    .default("client_authorization"),
  unitRounding: text("unit_rounding", { enum: UNIT_ROUNDINGS }).notNull().default("per_visit"),
  unitsPeriod: text("units_period", { enum: UNITS_PERIODS }).notNull().default("month"),
  layoutCheckedOn: date("layout_checked_on"),
  vendorContactName: text("vendor_contact_name"),
  vendorContactPhone: text("vendor_contact_phone"),
  /** 0171 (D-102): where the center takes special incident reports. */
  sirPhone: text("sir_phone"),
  sirFax: text("sir_fax"),
  sirFormUrl: text("sir_form_url"),
  active: boolean("active").notNull().default(true),
  ...audit,
});

export const vendorServices = app.table("vendor_services", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  /** D-179: exactly one of the Regional Center and the community partner place (facility) owns it. */
  regionalCenterId: uuid("regional_center_id"),
  facilityId: uuid("facility_id"),
  name: text("name").notNull(),
  /** Needed at a Regional Center; a partner may have none. */
  vendorNumber: text("vendor_number"),
  serviceCode: text("service_code").notNull(),
  subCode: text("sub_code"),
  unit: text("unit", { enum: SERVICE_UNITS }).notNull(),
  /** 0021: which note template a visit for this service uses. Null until set. */
  kind: text("kind", { enum: CLIENT_SERVICES }),
  active: boolean("active").notNull().default(true),
  ...audit,
});

/** Append-only (0003): a new rate is a new row with its start date. */
export const vendorServiceRates = app.table("vendor_service_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  vendorServiceId: uuid("vendor_service_id").notNull(),
  rateCents: integer("rate_cents").notNull(),
  effectiveFrom: date("effective_from").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

export const staff = app.table("staff", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  roles: text("roles", { enum: STAFF_ROLES }).array().notNull(),
  title: text("title").notNull(),
  region: text("region"),
  active: boolean("active").notNull().default(true),
  phone: text("phone"),
  supervisorId: uuid("supervisor_id"),
  languages: text("languages", { enum: LANGUAGES }).array().notNull().default(sql`'{en}'`),
  /** 0088: how the title reads in Spanish on the family portal. */
  titleForm: text("title_form", { enum: TITLE_FORMS }).notNull().default("neutral"),
  startDate: date("start_date"),
  /** 0099 (D-59): the last day they work; the worker switches them off when it ends. Only while active. */
  leavesOn: date("leaves_on"),
  /** 0024: where the person's day starts, for the first trip's miles. */
  startLat: numeric("start_lat", { precision: 9, scale: 6, mode: "number" }),
  startLng: numeric("start_lng", { precision: 9, scale: 6, mode: "number" }),
  /** 0024: the person's usual commute, taken off the first trip from the start point (Q-10). */
  commuteMiles: numeric("commute_miles", { precision: 5, scale: 1, mode: "number" }).notNull().default(0),
  /** 0030: their sign-in (PLAT-01); empty until they are invited. */
  userId: uuid("user_id"),
  /** 0055 (PAY-01): the ID the payroll system knows them by, unique in the agency. */
  payrollId: text("payroll_id"),
  ...audit,
});

export const credentialTypes = app.table("credential_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  requiredFor: text("required_for", { enum: STAFF_ROLES }).array().notNull().default(sql`'{}'`),
  expires: boolean("expires").notNull().default(true),
  active: boolean("active").notNull().default(true),
  ...audit,
});

export const credentials = app.table("credentials", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  credentialTypeId: uuid("credential_type_id").notNull(),
  number: text("number"),
  issuedOn: date("issued_on"),
  expiresOn: date("expires_on"),
  ...audit,
});

/** PLAT-12 (0150): a photo of one staff member, client or facility. A new photo replaces the row. */
export const profilePhotos = app.table("profile_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id"),
  clientId: uuid("client_id"),
  facilityId: uuid("facility_id"),
  blobKey: text("blob_key").notNull(),
  contentType: text("content_type", { enum: ["image/webp"] }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  /** D-131 (0186): who agreed to an individual's photo, and the day. Required on a client's photo, null on any other. */
  consentFrom: text("consent_from", { enum: PHOTO_CONSENT_FROM }),
  consentOn: date("consent_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** STAFF-05 (0151): a file on a staff record. The office keeps them; each person reads their own. */
export const staffDocuments = app.table("staff_documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  kind: text("kind", { enum: STAFF_DOCUMENT_KINDS }).notNull(),
  title: text("title").notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type", { enum: DOCUMENT_TYPES }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  blobKey: text("blob_key").notNull(),
  expiresOn: date("expires_on"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  uploadedBy: uuid("uploaded_by"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** STAFF-06 (0152): the agency's onboarding and offboarding steps. Archived, never deleted. */
export const checklistSteps = app.table("checklist_steps", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  list: text("list", { enum: CHECKLISTS }).notNull(),
  title: text("title").notNull(),
  who: text("who", { enum: CHECKLIST_WHO }).notNull(),
  position: integer("position").notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** STAFF-06 (0152): one step given to one staff member, with the words it had then. Only the tick changes. */
export const staffChecklistItems = app.table("staff_checklist_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  list: text("list", { enum: CHECKLISTS }).notNull(),
  stepId: uuid("step_id").notNull(),
  title: text("title").notNull(),
  who: text("who", { enum: CHECKLIST_WHO }).notNull(),
  position: integer("position").notNull(),
  givenAt: timestamp("given_at", { withTimezone: true }).notNull().defaultNow(),
  givenBy: uuid("given_by"),
  tickedAt: timestamp("ticked_at", { withTimezone: true }),
  tickedBy: uuid("ticked_by"),
});

/** CONTENT-09 (0153): an event on the company calendar, for some roles or everyone. */
export const companyEvents = app.table("company_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  title: text("title").notNull(),
  titleEs: text("title_es"),
  place: text("place"),
  placeEs: text("place_es"),
  day: date("day").notNull(),
  startsAt: time("starts_at"),
  endsAt: time("ends_at"),
  forRoles: text("for_roles", { enum: STAFF_ROLES }).array().notNull().default(sql`'{}'`),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

export const clients =app.table("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  preferredName: text("preferred_name"),
  dob: date("dob").notNull(),
  uci: text("uci"),
  regionalCenterId: uuid("regional_center_id").notNull(),
  services: text("services", { enum: CLIENT_SERVICES }).array().notNull().default(sql`'{}'`),
  status: text("status", { enum: CLIENT_STATUSES }).notNull().default("active"),
  dischargedAt: date("discharged_at"),
  language: text("language", { enum: LANGUAGES }).notNull().default("en"),
  addressLine: text("address_line"),
  city: text("city"),
  zip: text("zip"),
  /** 0023: the address as a map point, for the location check. Null until geocoded. */
  addressLat: numeric("address_lat", { precision: 9, scale: 6, mode: "number" }),
  addressLng: numeric("address_lng", { precision: 9, scale: 6, mode: "number" }),
  /** 0062: set by the database when the address line, city or ZIP changes. */
  addressChangedAt: timestamp("address_changed_at", { withTimezone: true }),
  /** 0023: this address's own check-in radius; null uses the agency's. */
  addressRadiusM: integer("address_radius_m"),
  coordinatorName: text("coordinator_name"),
  coordinatorEmail: text("coordinator_email"),
  coordinatorPhone: text("coordinator_phone"),
  bcbaId: uuid("bcba_id"),
  facilityId: uuid("facility_id"),
  /** 0054 (Q-14): why the records are kept past their date. */
  recordsHold: text("records_hold"),
  ...audit,
});

/** AUTH-06: what a renewal request asked for (migrations 0068, 0071). Never emailed (D-54). */
export const renewalRequests = app.table("renewal_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  authorizationId: uuid("authorization_id").notNull(),
  clientId: uuid("client_id").notNull(),
  units: numeric("units", { precision: 8, scale: 2, mode: "number" }).notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  reason: text("reason").notNull(),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  requestedBy: uuid("requested_by"),
  /** 0071: draft until staff mark it sent; then answered. What it asks for stays once sent (trigger). */
  status: text("status", { enum: RENEWAL_REQUEST_STATUSES }).notNull().default("draft"),
  sentOn: date("sent_on"),
  sentBy: uuid("sent_by"),
  answeredOn: date("answered_on"),
  answeredBy: uuid("answered_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** AUTH-07: terms never change (database trigger); a change is a new version. */
export const authorizations = app.table("authorizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  vendorServiceId: uuid("vendor_service_id").notNull(),
  number: text("number").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  unitsAuthorized: numeric("units_authorized", { precision: 8, scale: 2, mode: "number" }).notNull(),
  /** D-178: the units the office approves staff to use, at most the units authorized. */
  unitsApproved: numeric("units_approved", { precision: 8, scale: 2, mode: "number" }).notNull(),
  unitsUsed: numeric("units_used", { precision: 8, scale: 2, mode: "number" }).notNull().default(0),
  status: text("status", { enum: AUTHORIZATION_STATUSES }).notNull().default("active"),
  renewalRequestedAt: timestamp("renewal_requested_at", { withTimezone: true }),
  renewalRequestedBy: uuid("renewal_requested_by"),
  version: integer("version").notNull().default(1),
  supersedesId: uuid("supersedes_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** A client's visit code (D-113): a random token printed as a QR code for the binder at the home, never client data (visit-verification.md). */
export const cards = app.table("cards", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  kind: text("kind", { enum: ["qr_card", "site_placard", "nfc"] }).notNull().default("qr_card"),
  token: text("token").notNull(),
  shortCode: text("short_code").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  deactivatedReason: text("deactivated_reason", { enum: ["lost", "damaged", "discharged", "reissued"] }),
  createdBy: uuid("created_by"),
});

/** VISIT-01 to VISIT-05: a visit, booked against one of its client's authorizations. */
export const visits = app.table("visits", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  authorizationId: uuid("authorization_id").notNull(),
  scheduledStart: timestamp("scheduled_start", { withTimezone: true }).notNull(),
  scheduledEnd: timestamp("scheduled_end", { withTimezone: true }).notNull(),
  locationType: text("location_type", { enum: VISIT_LOCATIONS }).notNull().default("home"),
  facilityId: uuid("facility_id"),
  checkInAt: timestamp("check_in_at", { withTimezone: true }),
  checkInLat: numeric("check_in_lat", { precision: 9, scale: 6, mode: "number" }),
  checkInLng: numeric("check_in_lng", { precision: 9, scale: 6, mode: "number" }),
  checkInAccuracyM: integer("check_in_accuracy_m"),
  checkInCardId: uuid("check_in_card_id"),
  checkInMethod: text("check_in_method", { enum: CHECK_IN_METHODS }),
  /** 0023: why a check-in was manual; required for one, and only then. */
  manualReasonCode: text("manual_reason_code", { enum: MANUAL_REASONS }),
  manualReason: text("manual_reason"),
  checkOutAt: timestamp("check_out_at", { withTimezone: true }),
  checkOutLat: numeric("check_out_lat", { precision: 9, scale: 6, mode: "number" }),
  checkOutLng: numeric("check_out_lng", { precision: 9, scale: 6, mode: "number" }),
  checkOutAccuracyM: integer("check_out_accuracy_m"),
  checkOutCardId: uuid("check_out_card_id"),
  deviceId: text("device_id"),
  offline: boolean("offline").notNull().default(false),
  verification: text("verification", { enum: VISIT_VERIFICATIONS }),
  flags: jsonb("flags").$type<VisitFlag[]>().notNull().default([]),
  units: numeric("units", { precision: 8, scale: 2, mode: "number" }),
  status: text("status", { enum: VISIT_STATUSES }).notNull().default("scheduled"),
  cancelReason: text("cancel_reason"),
  /** 0073 (D-55): why a visit that was due did not happen. */
  missedReason: text("missed_reason", { enum: MISSED_REASONS }),
  missedNote: text("missed_note"),
  explanation: text("explanation"),
  /** BILL-02: the invoice line this visit was billed on. Once set, the visit is locked (APPR-06). */
  invoiceLineId: uuid("invoice_line_id"),
  /** PAY-02: the pay period this visit was paid in. Set when the period is exported; never changes after. */
  payPeriodId: uuid("pay_period_id"),
  /** 0120 (SCHED-01): the repeating booking this visit came from. */
  seriesId: uuid("series_id"),
  /** 0198 (VISIT-38): the day at one location this visit was booked in, with other individuals. */
  groupId: uuid("group_id"),
  /** 0184 (D-128): when and by whom the service log was last submitted. */
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  submittedBy: uuid("submitted_by"),
  /** 0185 (VISIT-26): where the service took place, on the service log. The facility only when the place is one. */
  serviceLogPlace: text("service_log_place", { enum: SERVICE_LOG_PLACES }),
  serviceLogFacilityId: uuid("service_log_facility_id"),
  /** 0187 (VISIT-27): the consultant's words on the service log. */
  servicesPerformed: text("services_performed"),
  additionalDetails: text("additional_details"),
  /** 0188 (VISIT-28, VISIT-29): the template version it was submitted on, its own fields' answers, and where in the community. */
  serviceLogTemplateId: uuid("service_log_template_id"),
  serviceLogAnswers: jsonb("service_log_answers").$type<NoteAnswers>().notNull().default({}),
  serviceLogPlaceDetail: text("service_log_place_detail"),
  ...audit,
});

/** APPR-01 to APPR-05: every decision on a visit. Insert only. */
export const approvals = app.table("approvals", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  visitId: uuid("visit_id").notNull(),
  decision: text("decision", { enum: APPROVAL_DECISIONS }).notNull(),
  comment: text("comment"),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }).notNull().defaultNow(),
});

/** CLIENT-03: the agency's template for each plan type. */
export const planTemplates = app.table("plan_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  type: text("type", { enum: PLAN_TYPES }).notNull(),
  name: text("name").notNull(),
  /** 0049, D-40: the plan's name in Spanish, for families who read Spanish. */
  nameEs: text("name_es"),
  sections: jsonb("sections").$type<PlanSectionTemplate[]>().notNull(),
  signerRoles: text("signer_roles", { enum: SIGNER_ROLES }).array().notNull().default(sql`'{}'`),
  reviewMonths: integer("review_months"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  /** 0078: set by a save on Settings: Plan templates; the tenant import then leaves the row alone. */
  editedAt: timestamp("edited_at", { withTimezone: true }),
  editedBy: uuid("edited_by"),
});

/** CLIENT-02: one row per version. A final version is locked (database trigger). */
export const plans = app.table("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  templateId: uuid("template_id").notNull(),
  type: text("type", { enum: PLAN_TYPES }).notNull(),
  title: text("title").notNull(),
  /** 0049, D-40: copied from the template's Spanish name. */
  titleEs: text("title_es"),
  version: integer("version").notNull(),
  status: text("status", { enum: PLAN_STATUSES }).notNull().default("draft"),
  sections: jsonb("sections").$type<PlanSectionTemplate[]>().notNull(),
  content: jsonb("content").$type<PlanContent>().notNull().default({}),
  supersedesId: uuid("supersedes_id"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  finalAt: timestamp("final_at", { withTimezone: true }),
  reviewDue: date("review_due"),
  /** PORTAL-03: the day staff asked the signers to sign by (0087). */
  signBy: date("sign_by"),
  /** 0081 (CLIENT-02): the optional supervisor review of a draft. */
  reviewerId: uuid("reviewer_id"),
  reviewAskedBy: uuid("review_asked_by"),
  reviewAskedAt: timestamp("review_asked_at", { withTimezone: true }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNote: text("review_note"),
  ...audit,
});

export const planSigners = app.table("plan_signers", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  planId: uuid("plan_id").notNull(),
  position: integer("position").notNull(),
  role: text("role", { enum: SIGNER_ROLES }).notNull(),
  name: text("name").notNull(),
  staffId: uuid("staff_id"),
  signedOn: date("signed_on"),
  method: text("method", { enum: SIGN_METHODS }),
  recordedAt: timestamp("recorded_at", { withTimezone: true }),
  recordedBy: uuid("recorded_by"),
  /** 0035, PORTAL-03: the contact who signs in the portal, and what they signed with. */
  contactId: uuid("contact_id"),
  signedName: text("signed_name"),
  signature: text("signature"),
  signedAt: timestamp("signed_at", { withTimezone: true }),
});

export const onCallShifts = app.table("on_call_shifts", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

export const crisisCalls = app.table("crisis_calls", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  takenBy: uuid("taken_by").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  minutes: integer("minutes"),
  caller: text("caller").notNull(),
  /** 0069: the language the caller spoke; null when not written down. */
  callerLanguage: text("caller_language", { enum: LANGUAGES }),
  concerns: text("concerns", { enum: CRISIS_CONCERNS }).array().notNull().default(sql`'{}'`),
  /** 0075: the plan steps tried on the call, by title. */
  stepsUsed: text("steps_used").array().notNull().default(sql`'{}'`),
  /** 0168: when 911 was called, as marked during the call; null when nobody marked it. */
  emergencyCalledAt: timestamp("emergency_called_at", { withTimezone: true }),
  situation: text("situation").notNull(),
  actions: text("actions").notNull().default(""),
  outcome: text("outcome", { enum: CRISIS_OUTCOMES }).notNull(),
  followUp: text("follow_up", { enum: FOLLOW_UP_KINDS }).notNull().default("none"),
  followUpStaffId: uuid("follow_up_staff_id"),
  followUpNote: text("follow_up_note").notNull().default(""),
  followUpDoneAt: timestamp("follow_up_done_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** TASK-01 to TASK-03: one thing one person has to do by a day; CRISIS-04 follow-ups too (migration 0140). */
export const tasks = app.table("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  title: text("title").notNull().default(""),
  notes: text("notes").notNull().default(""),
  dueOn: date("due_on").notNull(),
  assigneeId: uuid("assignee_id").notNull(),
  clientId: uuid("client_id"),
  repeat: text("repeat", { enum: TASK_REPEATS }).notNull().default("none"),
  previousId: uuid("previous_id"),
  crisisCallId: uuid("crisis_call_id"),
  incidentId: uuid("incident_id"),
  doneAt: timestamp("done_at", { withTimezone: true }),
  doneBy: uuid("done_by"),
  doneNote: text("done_note").notNull().default(""),
  escalatedAt: timestamp("escalated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** QA-01: the agency's incident kinds. A default has a code and the screens' words; one the agency adds has its own name (migration 0145). */
export const incidentKinds = app.table("incident_kinds", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  code: text("code", { enum: INCIDENT_KIND_DEFAULTS }),
  nameEn: text("name_en"),
  nameEs: text("name_es"),
  active: boolean("active").notNull().default(true),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** QA-01, QA-02: an incident a staff member reported, and its review (migration 0145). */
export const incidents = app.table("incidents", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  place: text("place").notNull(),
  kindId: uuid("kind_id").notNull(),
  clientId: uuid("client_id"),
  whatHappened: text("what_happened").notNull(),
  injuries: text("injuries").notNull().default(""),
  actionTaken: text("action_taken").notNull().default(""),
  reportedBy: uuid("reported_by").notNull(),
  reportedAt: timestamp("reported_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: uuid("reviewed_by"),
  reviewNote: text("review_note").notNull().default(""),
  /** 0171 (D-102): "Did any of these happen?" Empty: none of these. Null: reported before the question. */
  sirAnswers: text("sir_answers", { enum: SIR_ANSWERS }).array(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** QA-05, QA-06 (D-102): an incident's special report to the Regional Center (migration 0171). Only the office sees it. */
export const specialReports = app.table("special_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  incidentId: uuid("incident_id").notNull(),
  state: text("state", { enum: SPECIAL_REPORT_STATES }).notNull().default("to_confirm"),
  learnedAt: timestamp("learned_at", { withTimezone: true }).notNull(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decidedBy: uuid("decided_by"),
  decidedNote: text("decided_note").notNull().default(""),
  firstHow: text("first_how", { enum: SIR_HOW }),
  firstAt: timestamp("first_at", { withTimezone: true }),
  firstBy: uuid("first_by"),
  firstRef: text("first_ref").notNull().default(""),
  /** D-102 part 2: the written report's answers; empty until the office saves them. */
  written: jsonb("written").$type<Partial<SirWritten>>().notNull().default({}),
  sentHow: text("sent_how", { enum: SIR_HOW }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  sentBy: uuid("sent_by"),
  sentRef: text("sent_ref").notNull().default(""),
  sentTo: uuid("sent_to").array().notNull().default(sql`'{}'`),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
  withdrawnBy: uuid("withdrawn_by"),
  withdrawnReason: text("withdrawn_reason").notNull().default(""),
  withdrawnHow: text("withdrawn_how", { enum: SIR_HOW }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** D-102: another agency told, or an update after the written report. Kept, never changed. */
export const specialReportEntries = app.table("special_report_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  reportId: uuid("report_id").notNull(),
  kind: text("kind", { enum: ["agency", "update"] }).notNull(),
  agency: text("agency", { enum: SIR_AGENCIES }),
  office: text("office").notNull().default(""),
  how: text("how", { enum: SIR_HOW }),
  at: timestamp("at", { withTimezone: true }).notNull(),
  by: uuid("by").notNull(),
  number: text("number").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** QA-01: the staff who were there (migration 0145). */
export const incidentStaff = app.table(
  "incident_staff",
  {
    id: uuid("id").notNull().defaultRandom(),
    tenantId: tenantId(),
    incidentId: uuid("incident_id").notNull(),
    staffId: uuid("staff_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.incidentId, t.staffId] })],
);

/** CONTENT-10: a question a staff member asked the office, and its answer (migration 0141). */
export const officeQuestions = app.table("office_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  askedBy: uuid("asked_by").notNull(),
  question: text("question").notNull(),
  askedAt: timestamp("asked_at", { withTimezone: true }).notNull().defaultNow(),
  answer: text("answer").notNull().default(""),
  answeredBy: uuid("answered_by"),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
  guideItemId: uuid("guide_item_id"),
});

/** MSG-01: a conversation between staff, one to one or a named group (migration 0147). */
export const conversations = app.table("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  kind: text("kind", { enum: ["direct", "group"] }).notNull(),
  name: text("name"),
  directKey: text("direct_key"),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
});

/** MSG-01, MSG-04: who is in a conversation, since when, until when, and what they have read. */
export const conversationMembers = app.table(
  "conversation_members",
  {
    id: uuid("id").notNull().defaultRandom(),
    tenantId: tenantId(),
    conversationId: uuid("conversation_id").notNull(),
    staffId: uuid("staff_id").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    lastReadAt: timestamp("last_read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.conversationId, t.staffId] })],
);

/** MSG-02: one message. Client data: only the conversation reads it (migration 0147). */
export const messages = app.table("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  conversationId: uuid("conversation_id").notNull(),
  senderId: uuid("sender_id").notNull(),
  body: text("body").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

/** CRISIS-06: a call to the crisis number through the phone add-on, until it is logged (migration 0094). */
export const phoneCalls = app.table("phone_calls", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  providerCallId: text("provider_call_id").notNull(),
  fromNumber: text("from_number").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  routedTo: uuid("routed_to"),
  state: text("state", { enum: ["ringing", "answered", "ended", "missed"] }).notNull().default("ringing"),
  seconds: integer("seconds"),
  crisisCallId: uuid("crisis_call_id"),
});

/** CLIENT-05: who works on a client besides their BCBA supervisor, and when (migration 0025). */
export const clientTeam = app.table("client_team", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  role: text("role", { enum: CASE_ROLES }).notNull(),
  note: text("note").notNull().default(""),
  startedOn: date("started_on").notNull().default(sql`current_date`),
  endedOn: date("ended_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  endedBy: uuid("ended_by"),
});

/** CLIENT-09: what a client is diagnosed with (migration 0166). */
export const clientDiagnoses = app.table("client_diagnoses", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  name: text("name").notNull(),
  code: text("code"),
  diagnosedOn: date("diagnosed_on"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** CLIENT-01: the people and places the agency may reach about a client (migration 0025). */
export const clientContacts = app.table("client_contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  name: text("name").notNull(),
  relationship: text("relationship", { enum: CONTACT_RELATIONSHIPS }).notNull(),
  detail: text("detail").notNull().default(""),
  phone: text("phone"),
  email: text("email"),
  language: text("language", { enum: LANGUAGES }).notNull().default("en"),
  contactBy: text("contact_by", { enum: CONTACT_METHODS }).array().notNull().default(sql`'{}'::text[]`),
  releaseExpiresOn: date("release_expires_on"),
  /** 0083 (PORTAL-04): a facility contact who sees the facility staff's training on the portal home. */
  houseManager: boolean("house_manager").notNull().default(false),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  /** 0030: their portal sign-in (PORTAL-01). One person may be a contact for several clients. */
  userId: uuid("user_id"),
  portalInvitedAt: timestamp("portal_invited_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** VISIT-08: how often each target behavior happened in a visit, and for how long (migration 0027). */
export const visitBehaviors = app.table(
  "visit_behaviors",
  {
    id: uuid("id").notNull().defaultRandom(),
    tenantId: tenantId(),
    visitId: uuid("visit_id").notNull(),
    behavior: text("behavior").notNull(),
    count: integer("count").notNull().default(0),
    seconds: integer("seconds").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.visitId, t.behavior] })],
);

/** CLIENT-07: a file on a client's record; the bytes are in object storage (migration 0026). */
export const documents = app.table("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  kind: text("kind", { enum: DOCUMENT_KINDS }).notNull(),
  title: text("title").notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type", { enum: DOCUMENT_TYPES }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  blobKey: text("blob_key").notNull(),
  familyCanSee: boolean("family_can_see").notNull().default(false),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  uploadedBy: uuid("uploaded_by"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

export const holidays = app.table("holidays", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  day: date("day").notNull(),
  name: text("name").notNull(),
  /** 0070, PLAT-07: crisis visits only, or nothing booked. */
  policy: text("policy", { enum: HOLIDAY_POLICIES }).notNull().default("crisis_only"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceEligibility = app.table("service_eligibility", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  service: text("service", { enum: CLIENT_SERVICES }).notNull(),
  minAge: integer("min_age").notNull(),
});

export const referrals = app.table("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  source: text("source", { enum: REFERRAL_SOURCES }).notNull(),
  regionalCenterId: uuid("regional_center_id").notNull(),
  coordinatorName: text("coordinator_name").notNull(),
  coordinatorEmail: text("coordinator_email"),
  coordinatorPhone: text("coordinator_phone"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  dob: date("dob").notNull(),
  uci: text("uci"),
  language: text("language", { enum: LANGUAGES }).notNull().default("en"),
  service: text("service", { enum: CLIENT_SERVICES }).notNull(),
  reason: text("reason").notNull(),
  city: text("city"),
  urgency: text("urgency", { enum: REFERRAL_URGENCIES }),
  // REF-02 (D-48): the rest of a crisis referral form, all optional.
  diagnosis: text("diagnosis"),
  behaviors: text("behaviors"),
  risks: text("risks", { enum: REFERRAL_RISKS }).array().notNull().default(sql`'{}'`),
  living: text("living", { enum: LIVING_SITUATIONS }),
  school: text("school"),
  guardianName: text("guardian_name"),
  guardianRole: text("guardian_role", { enum: GUARDIAN_ROLES }),
  guardianPhone: text("guardian_phone"),
  interpreter: boolean("interpreter").notNull().default(false),
  status: text("status", { enum: REFERRAL_STATUSES }).notNull().default("new"),
  respondBy: timestamp("respond_by", { withTimezone: true }).notNull(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  clientId: uuid("client_id"),
  /** D-117 (0178): what comes next, on which day, and who does it. */
  nextStep: text("next_step", { enum: REFERRAL_NEXT_STEPS }),
  nextOn: date("next_on"),
  nextStaffId: uuid("next_staff_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** REF-01: a file sent with a referral. The bytes are in object storage; IDs only in the key. */
export const referralFiles = app.table("referral_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  referralId: uuid("referral_id").notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type", { enum: DOCUMENT_TYPES }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  blobKey: text("blob_key").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  uploadedBy: uuid("uploaded_by"),
});

/** WEB-09: a person shown on the agency's website, with a public title (migration 0060). */
export const websiteTeam = app.table("website_team", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  titleEn: text("title_en").notNull(),
  titleEs: text("title_es").notNull(),
  position: smallint("position").notNull().default(1),
  ...audit,
});

/** DASH-05: a report a person gets an email about, and how often (migration 0077). */
export const reportSchedules = app.table("report_schedules", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  report: text("report", { enum: REPORTS }).notNull(),
  every: text("every", { enum: REPORT_EMAIL_EVERY }).notNull(),
  lastSentOn: date("last_sent_on").notNull().default(sql`current_date`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** WEB-11: a role on the agency's careers page (migration 0064). */
export const jobOpenings = app.table("job_openings", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  title: jsonb("title").$type<LocalText>().notNull(),
  area: jsonb("area").$type<LocalText>().notNull(),
  schedule: text("schedule", { enum: JOB_SCHEDULES }).notNull(),
  description: jsonb("description").$type<LocalText>().notNull(),
  applyEmail: text("apply_email"),
  applyUrl: text("apply_url"),
  position: smallint("position").notNull().default(1),
  open: boolean("open").notNull().default(true),
  ...audit,
});

/** WEB-10: a home page section's place, on/off and own words (migration 0063). One row per kind, made on the first change. */
export const websiteBlocks = app.table("website_blocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  kind: text("kind", { enum: WEBSITE_BLOCKS }).notNull(),
  position: smallint("position").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  title: jsonb("title").$type<LocalText>(),
  body: jsonb("body").$type<LocalText>(),
  items: jsonb("items").$type<WebsiteFact[] | AudienceText[]>().notNull().default([]),
  ...audit,
});

/** WEB-13: a service's own words on the services page (migration 0107). One row per kind, made on the first change. */
export const websiteServices = app.table("website_services", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  kind: text("kind", { enum: CLIENT_SERVICES }).notNull(),
  privatePay: boolean("private_pay").notNull().default(false),
  summary: jsonb("summary").$type<LocalText>(),
  body: jsonb("body").$type<LocalText>(),
  steps: jsonb("steps").$type<LocalText[]>().notNull().default([]),
  ...audit,
});

/** WEB-16: a message a visitor sent from the website's contact page (migration 0110). */
export const websiteMessages = app.table("website_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  key: uuid("key"),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  topic: text("topic", { enum: MESSAGE_TOPICS }).notNull(),
  body: text("body").notNull(),
  lang: text("lang", { enum: ["en", "es"] }).notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  doneAt: timestamp("done_at", { withTimezone: true }),
  doneBy: uuid("done_by"),
});

/** WEB-15: what a person said about the agency, shown with their written agreement (migration 0109). */
export const websiteTestimonials = app.table("website_testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  quote: jsonb("quote").$type<LocalText>().notNull(),
  name: text("name"),
  role: text("role", { enum: TESTIMONIAL_ROLES }).notNull(),
  service: text("service", { enum: CLIENT_SERVICES }),
  position: smallint("position").notNull().default(1),
  shown: boolean("shown").notNull().default(true),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  consentedBy: uuid("consented_by"),
  ...audit,
});

/** WEB-08: an image on the agency's public website, one per slot (migration 0060). The bytes are in object storage. */
export const siteImages = app.table("site_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  slot: text("slot", { enum: STORED_IMAGE_SLOTS }).notNull(),
  /** WEB-09: the person a portrait shows. */
  staffId: uuid("staff_id"),
  blobKey: text("blob_key").notNull(),
  contentType: text("content_type", { enum: BRAND_IMAGE_TYPES }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  width: integer("width"),
  height: integer("height"),
  altEn: text("alt_en"),
  altEs: text("alt_es"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

export const referralEvents = app.table("referral_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  referralId: uuid("referral_id").notNull(),
  /** The status it had after this. */
  status: text("status", { enum: REFERRAL_STATUSES }).notNull(),
  kind: text("kind", { enum: REFERRAL_EVENT_KINDS }).notNull().default("status"),
  how: text("how", { enum: REFERRAL_CONTACT_HOWS }),
  withWho: text("with_who", { enum: REFERRAL_CONTACT_WHO }),
  reached: boolean("reached"),
  reason: text("reason", { enum: [...new Set([...WAITLIST_REASONS, ...DECLINE_REASONS])] as [ReferralReason, ...ReferralReason[]] }),
  note: text("note").notNull().default(""),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** BILL-05, BILL-06: a center's month as entered in eBilling, and its payment. Only the payment changes. */
export const invoices = app.table("invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  regionalCenterId: uuid("regional_center_id").notNull(),
  month: date("month").notNull(),
  lines: integer("lines").notNull(),
  units: numeric("units", { precision: 10, scale: 2, mode: "number" }).notNull(),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  enteredOn: date("entered_on").notNull(),
  enteredAt: timestamp("entered_at", { withTimezone: true }).notNull().defaultNow(),
  enteredBy: uuid("entered_by"),
  paidCents: bigint("paid_cents", { mode: "number" }),
  paidOn: date("paid_on"),
  paymentNote: text("payment_note"),
});

/** BILL-01, BILL-02: one line per client and authorization, as entered. Insert only. */
export const invoiceLines = app.table("invoice_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  invoiceId: uuid("invoice_id").notNull(),
  clientId: uuid("client_id").notNull(),
  authorizationId: uuid("authorization_id").notNull(),
  days: jsonb("days").$type<{ day: string; units: number }[]>().notNull(),
  units: numeric("units", { precision: 10, scale: 2, mode: "number" }).notNull(),
  rateCents: integer("rate_cents"),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
});

/** DASH-04: monthly hour target per consultant or BCBA, from its first month until a newer one starts. */
export const hourTargets = app.table("hour_targets", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  startsOn: date("starts_on").notNull(),
  hours: numeric("hours", { precision: 5, scale: 1, mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** One row per agency: the rules its settings pages switch (PLAT-07). No row means every default. */
export const agencySettings = app.table("agency_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  holidaysLowerTargets: boolean("holidays_lower_targets").notNull().default(true),
  /** 0070, PLAT-07: crisis visits may be booked on a crisis-only holiday. */
  holidayCrisisVisits: boolean("holiday_crisis_visits").notNull().default(true),
  legalName: text("legal_name"),
  mainPhone: text("main_phone"),
  referralEmail: text("referral_email"),
  mailingAddress: text("mailing_address"),
  mileageStart: text("mileage_start", { enum: ["home", "first_visit"] }).notNull().default("home"),
  mileageDeductCommute: boolean("mileage_deduct_commute").notNull().default(true),
  mileageFlagPercent: integer("mileage_flag_percent").notNull().default(10),
  checkInRadiusMeters: integer("check_in_radius_meters").notNull().default(150),
  gpsAccuracyMeters: integer("gps_accuracy_meters").notNull().default(100),
  scheduleWindowMinutes: integer("schedule_window_minutes").notNull().default(60),
  clockSkewMinutes: integer("clock_skew_minutes").notNull().default(5),
  autoApprove: boolean("auto_approve").notNull().default(true),
  reviewFirstVisits: integer("review_first_visits").notNull().default(0),
  /** 0184 (DASH-03, D-128): hours after check-out before a visit not yet submitted is late. */
  submitOverdueHours: integer("submit_overdue_hours").notNull().default(24),
  /** 0054 (Q-14): records are kept this many years after discharge, and a minor's until this age. */
  retentionYears: integer("retention_years").notNull().default(7),
  retentionMinorAge: integer("retention_minor_age").notNull().default(19),
  /** 0055 (PAY-01, Q-09): the payroll file's layout and its earning codes. */
  payrollLayout: text("payroll_layout", { enum: ["detail", "earnings"] }).notNull().default("detail"),
  payrollMileageCode: text("payroll_mileage_code").notNull().default("MILEAGE"),
  payrollExpenseCode: text("payroll_expense_code").notNull().default("REIMB"),
  /** 0056 (Q-29): the drive to a facility session is paid, and the next trip starts there. */
  mileageFacilitySessions: boolean("mileage_facility_sessions").notNull().default(true),
  /** 0193 (D-175): what the consultant app shows. Null: never chosen, which counts as on. */
  driveTimes: boolean("drive_times"),
  payMiles: boolean("pay_miles"),
  /** 0058 (CONTENT-08): BCBAs may write and publish news and library items. */
  contentBcbaPublish: boolean("content_bcba_publish").notNull().default(false),
  /** 0179 (LMS-05): BCBAs may build training courses. */
  trainingBcbaBuild: boolean("training_bcba_build").notNull().default(false),
  /** 0059 (WEB-07): the website footer's own details. */
  publicEmail: text("public_email"),
  phoneHours: jsonb("phone_hours").$type<LocalText>(),
  tagline: jsonb("tagline").$type<LocalText>(),
  bcbaCertificate: text("bcba_certificate"),
  /** WEB-12: the ZIP codes served, 5 digits or a 3-digit start (migration 0065). */
  serviceZips: text("service_zips").array().notNull().default([]),
  /** WEB-14: the about page (migration 0108). */
  aboutIntro: jsonb("about_intro").$type<LocalText>(),
  aboutStory: jsonb("about_story").$type<LocalText>(),
  aboutMission: jsonb("about_mission").$type<LocalText>(),
  aboutValues: jsonb("about_values").$type<WebsitePoint[]>().notNull().default([]),
  aboutDifferent: jsonb("about_different").$type<WebsitePoint[]>().notNull().default([]),
  /** 0130 (RPT-03): days before a report is due that notices go, beside 60 and 30. */
  reportAlertDays: integer("report_alert_days").array().notNull().default([]),
  /** 0132 (SUP-02, D-71): supervised minutes as a share of delivered hours, in percent, and the fewest meetings a month. */
  supervisionPercent: numeric("supervision_percent", { precision: 3, scale: 1, mode: "number" }).notNull().default(5),
  supervisionMeetings: integer("supervision_meetings").notNull().default(2),
  /** 0160 (CAL-01): staff may connect a calendar, with these providers. */
  calendarSyncOn: boolean("calendar_sync_on").notNull().default(false),
  calendarProviders: text("calendar_providers", { enum: CALENDAR_PROVIDERS }).array().notNull().default(sql`'{}'`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** VISIT-07: one row per version of a service's clinical note template. Rows are never changed. */
export const noteTemplates = app.table("note_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  service: text("service", { enum: CLIENT_SERVICES }).notNull(),
  version: integer("version").notNull(),
  name: text("name").notNull(),
  fields: jsonb("fields").$type<NoteField[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** 0188 (VISIT-28): one row per version of a service's service log template. Rows are never changed. */
export const serviceLogTemplates = app.table("service_log_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  service: text("service", { enum: CLIENT_SERVICES }).notNull(),
  version: integer("version").notNull(),
  fields: jsonb("fields").$type<NoteField[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/**
 * 0022, 0184 (VISIT-07, VISIT-09, D-128): a note about one individual, for a
 * visit or on its own. A submitted row is never changed. Before D-128 a
 * send-back added a version; those rows are kept.
 */
export const individualNotes = app.table("individual_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  visitId: uuid("visit_id"),
  version: integer("version").notNull().default(1),
  templateId: uuid("template_id").notNull(),
  answers: jsonb("answers").$type<NoteAnswers>().notNull().default({}),
  aiDrafted: boolean("ai_drafted").notNull().default(false),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  submittedBy: uuid("submitted_by"),
  ...audit,
});

/** 0184 (VISIT-25, D-128): a dated addendum under a submitted note. Insert only. */
export const noteAddenda = app.table("note_addenda", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  noteId: uuid("note_id").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by").notNull(),
});

export const mileageRates = app.table("mileage_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  rateMills: integer("rate_mills").notNull(),
  effectiveFrom: date("effective_from").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** EXP-01, EXP-02: the trip that arrived at a visit, and the miles claimed for it (0024). */
export const trips = app.table("trips", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  /** 0056 (Q-29): a trip arrives at a visit or at a facility session, never both. */
  visitId: uuid("visit_id"),
  sessionId: uuid("session_id"),
  fromKind: text("from_kind", { enum: TRIP_STARTS }).notNull(),
  fromVisitId: uuid("from_visit_id"),
  fromSessionId: uuid("from_session_id"),
  fromLat: numeric("from_lat", { precision: 9, scale: 6, mode: "number" }),
  fromLng: numeric("from_lng", { precision: 9, scale: 6, mode: "number" }),
  toLat: numeric("to_lat", { precision: 9, scale: 6, mode: "number" }),
  toLng: numeric("to_lng", { precision: 9, scale: 6, mode: "number" }),
  roadMiles: numeric("road_miles", { precision: 6, scale: 1, mode: "number" }),
  estimated: boolean("estimated").notNull().default(false),
  commuteMiles: numeric("commute_miles", { precision: 5, scale: 1, mode: "number" }).notNull().default(0),
  calculatedMiles: numeric("calculated_miles", { precision: 6, scale: 1, mode: "number" }),
  claimedMiles: numeric("claimed_miles", { precision: 6, scale: 1, mode: "number" }).notNull(),
  editReason: text("edit_reason"),
  rateMills: integer("rate_mills"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

export const auditEvents = app.table("audit_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actorId: uuid("actor_id"),
  actorType: text("actor_type", { enum: ["staff", "portal", "platform", "system"] }).notNull(),
  action: text("action", {
    enum: ["view", "create", "update", "export", "share", "sign", "sign_in", "sign_in_failed", "sign_out", "break_glass"],
  }).notNull(),
  entity: text("entity").notNull(),
  entityId: uuid("entity_id"),
  clientId: uuid("client_id"),
  ip: inet("ip"),
  deviceId: text("device_id"),
  detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
});

export const tenantBranding = platform.table("tenant_branding", {
  tenantId: uuid("tenant_id").primaryKey().references(() => tenants.id),
  displayName: text("display_name").notNull(),
  shortName: text("short_name"),
  theme: jsonb("theme").$type<Record<string, unknown>>().notNull().default({}),
  logoLight: text("logo_light"),
  logoDark: text("logo_dark"),
  mark: text("mark"),
  supportEmail: text("support_email"),
  supportPhone: text("support_phone"),
  crisisLineNumber: text("crisis_line_number"),
  privacyUrl: text("privacy_url"),
  termsUrl: text("terms_url"),
  terminology: jsonb("terminology").$type<Record<string, { en: string; es: string }>>().notNull().default({}),
  /** 0102 (D-60): the logo's height on the sign-in pages, and the panel's line in both languages. */
  signInLogoHeight: smallint("sign_in_logo_height"),
  signInLineEn: text("sign_in_line_en"),
  signInLineEs: text("sign_in_line_es"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  /** 0079: the agency changed its branding in the app; the import leaves the row. */
  editedAt: timestamp("edited_at", { withTimezone: true }),
});

/** NAV-05: one person's sidebar choices; only their own row is visible (migration 0032). */
/** PLAT-04: one notice for one staff member. Kind and record only: no words, no client data (0044). */
export const notifications = app.table(
  "notifications",
  {
    id: uuid("id").notNull().defaultRandom(),
    tenantId: tenantId(),
    staffId: uuid("staff_id").notNull(),
    kind: text("kind", { enum: NOTIFICATION_KINDS }).notNull(),
    entityId: uuid("entity_id").notNull(),
    detail: jsonb("detail").$type<{ days?: number }>().notNull().default({}),
    dedupeKey: text("dedupe_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.id] })],
);

export const userPreferences = app.table(
  "user_preferences",
  {
    id: uuid("id").notNull().defaultRandom(),
    tenantId: tenantId(),
    staffId: uuid("staff_id").notNull(),
    sidebarCollapsed: boolean("sidebar_collapsed"),
    showPinned: boolean("show_pinned").notNull().default(true),
    language: text("language", { enum: ["en", "es"] }),
    /** REL-18: the newest release this person has read on What's new, in each app. */
    readReleaseStaff: text("read_release_staff"),
    readReleaseField: text("read_release_field"),
    /** REL-19: the newest release this person was emailed about. */
    emailedRelease: text("emailed_release"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.staffId] })],
);

/** NAV-08: up to 5 clients a person keeps in the sidebar; pins out of their client scope are hidden (migration 0032). */
export const userPinnedClients = app.table(
  "user_pinned_clients",
  {
    id: uuid("id").notNull().defaultRandom(),
    tenantId: tenantId(),
    staffId: uuid("staff_id").notNull(),
    clientId: uuid("client_id").notNull(),
    pinnedAt: timestamp("pinned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.staffId, t.clientId] })],
);

/** PAY-01, PAY-02: a pay period; exporting it snapshots its lines and locks it (migration 0033). */
export const payPeriods = app.table("pay_periods", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  status: text("status", { enum: ["open", "exported"] }).notNull().default("open"),
  exportedAt: timestamp("exported_at", { withTimezone: true }),
  exportedBy: uuid("exported_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** PAY-03: an exported period sent straight to the payroll provider. One per period, insert only. */
export const payrollPushes = app.table("payroll_pushes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  payPeriodId: uuid("pay_period_id").notNull(),
  provider: text("provider").notNull(),
  reference: text("reference").notNull(),
  lines: integer("lines").notNull(),
  pushedAt: timestamp("pushed_at", { withTimezone: true }).notNull().defaultNow(),
  pushedBy: uuid("pushed_by"),
});

/** PAY-01: one exported line, per staff member, day and pay code. Insert only. */
export const payExportLines = app.table("pay_export_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  payPeriodId: uuid("pay_period_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  day: date("day").notNull(),
  payCode: text("pay_code").notNull(),
  visits: integer("visits").notNull(),
  hours: numeric("hours", { precision: 6, scale: 2, mode: "number" }).notNull(),
  miles: numeric("miles", { precision: 7, scale: 1, mode: "number" }).notNull().default(0),
  mileageCents: integer("mileage_cents").notNull().default(0),
  expensesCents: integer("expenses_cents").notNull().default(0),
  late: boolean("late").notNull().default(false),
});

/** BILL-07: a facility or agency billed directly for consulting and training (migration 0034). */
export const customers = app.table("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  addressLine: text("address_line"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  termsDays: integer("terms_days").notNull().default(30),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** VISIT-10: a group home, day program or supported living site. A visit there checks in by location, with no card. */
export const facilities = app.table("facilities", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  type: text("type", { enum: FACILITY_TYPES }).notNull(),
  addressLine: text("address_line").notNull(),
  city: text("city").notNull(),
  zip: text("zip").notNull(),
  addressLat: numeric("address_lat", { precision: 9, scale: 6, mode: "number" }),
  addressLng: numeric("address_lng", { precision: 9, scale: 6, mode: "number" }),
  addressRadiusM: integer("address_radius_m"),
  phone: text("phone"),
  customerId: uuid("customer_id"),
  active: boolean("active").notNull().default(true),
  ...audit,
});

/** VISIT-18: who the office assigned to a Regional Center, facility or private-pay customer (migration 0167). Exactly one place each. */
export const placeAssignments = app.table("place_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  regionalCenterId: uuid("regional_center_id"),
  facilityId: uuid("facility_id"),
  customerId: uuid("customer_id"),
  startedOn: date("started_on").notNull().default(sql`current_date`),
  endedOn: date("ended_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  endedBy: uuid("ended_by"),
});

/** EXP-03: money spent for a visit besides mileage, with an optional receipt photo (migration 0041). Insert and delete only. */
export const visitExpenses = app.table("visit_expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  visitId: uuid("visit_id").notNull(),
  category: text("category", { enum: EXPENSE_CATEGORIES }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  note: text("note"),
  receiptKey: text("receipt_key"),
  receiptType: text("receipt_type"),
  receiptBytes: integer("receipt_bytes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** VISIT-10: training or consulting at a facility for its staff (migration 0040). No client. */
export const facilitySessions = app.table("facility_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  facilityId: uuid("facility_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  service: text("service", { enum: PRIVATE_PAY_SERVICES }).notNull(),
  topic: text("topic"),
  scheduledStart: timestamp("scheduled_start", { withTimezone: true }).notNull(),
  scheduledEnd: timestamp("scheduled_end", { withTimezone: true }).notNull(),
  status: text("status", { enum: FACILITY_SESSION_STATUSES }).notNull().default("scheduled"),
  checkInAt: timestamp("check_in_at", { withTimezone: true }),
  checkInLat: numeric("check_in_lat", { precision: 9, scale: 6, mode: "number" }),
  checkInLng: numeric("check_in_lng", { precision: 9, scale: 6, mode: "number" }),
  checkInAccuracyM: integer("check_in_accuracy_m"),
  checkOutAt: timestamp("check_out_at", { withTimezone: true }),
  checkOutLat: numeric("check_out_lat", { precision: 9, scale: 6, mode: "number" }),
  checkOutLng: numeric("check_out_lng", { precision: 9, scale: 6, mode: "number" }),
  checkOutAccuracyM: integer("check_out_accuracy_m"),
  offline: boolean("offline").notNull().default(false),
  verification: text("verification", { enum: VISIT_VERIFICATIONS }),
  flags: jsonb("flags").$type<VisitFlag[]>().notNull().default([]),
  cancelReason: text("cancel_reason"),
  invoiceLineId: uuid("invoice_line_id"),
  payPeriodId: uuid("pay_period_id"),
  /** 0173 (D-111): how the office knows a session nobody checked in to took place, and who said so. */
  heldNote: text("held_note"),
  heldAt: timestamp("held_at", { withTimezone: true }),
  heldBy: uuid("held_by"),
  ...audit,
});

/** BILL-07: a customer's rate for a service from a day on. Insert and delete only. */
export const customerRates = app.table("customer_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  customerId: uuid("customer_id").notNull(),
  service: text("service", { enum: PRIVATE_PAY_SERVICES }).notNull(),
  unit: text("unit", { enum: PRIVATE_PAY_UNITS }).notNull(),
  rateCents: integer("rate_cents").notNull(),
  effectiveFrom: date("effective_from").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** BILL-07: a private-pay invoice. A draft until issued; then only payment, void and email change. */
export const privateInvoices = app.table("private_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  customerId: uuid("customer_id").notNull(),
  status: text("status", { enum: PRIVATE_INVOICE_STATUSES }).notNull().default("draft"),
  memo: text("memo"),
  number: integer("number"),
  issuedOn: date("issued_on"),
  dueOn: date("due_on"),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  issuedBy: uuid("issued_by"),
  emailedTo: text("emailed_to"),
  emailedAt: timestamp("emailed_at", { withTimezone: true }),
  /** All payments together and the last day paid, kept by the database from the payments (0172). */
  paidCents: bigint("paid_cents", { mode: "number" }),
  paidOn: date("paid_on"),
  voidedAt: timestamp("voided_at", { withTimezone: true }),
  voidReason: text("void_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** BILL-07: a line of a private-pay invoice. Added and removed only while it is a draft. */
export const privateInvoiceLines = app.table("private_invoice_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  invoiceId: uuid("invoice_id").notNull(),
  day: date("day").notNull(),
  service: text("service", { enum: PRIVATE_PAY_SERVICES }).notNull(),
  unit: text("unit", { enum: PRIVATE_PAY_UNITS }).notNull(),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 7, scale: 2, mode: "number" }).notNull(),
  rateCents: integer("rate_cents").notNull(),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** BILL-07 (0172, D-109): a payment on an issued private-pay invoice. The database keeps the invoice's total and status from these. */
export const privateInvoicePayments = app.table("private_invoice_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  invoiceId: uuid("invoice_id").notNull(),
  amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  paidOn: date("paid_on").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** BILL-07 (0172, D-109): an email sent about an invoice: the invoice itself, or a reminder that it is late. */
export const privateInvoiceEmails = app.table("private_invoice_emails", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  invoiceId: uuid("invoice_id").notNull(),
  kind: text("kind", { enum: PRIVATE_INVOICE_EMAILS }).notNull(),
  sentTo: text("sent_to").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  sentBy: uuid("sent_by"),
});

/** LMS-01, LMS-04 (0036): a course loaded from the agency's folder. */
export const courses = app.table("courses", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  key: text("key").notNull(),
  title: jsonb("title").$type<Localized>().notNull(),
  summary: jsonb("summary").$type<Partial<Localized>>().notNull().default({}),
  /** When the lessons people see last changed: loaded from a folder, or published. */
  loadedAt: timestamp("loaded_at", { withTimezone: true }).notNull().defaultNow(),
  /** Retired: nobody sees it. Put back by clearing it. */
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  /** 0179: null until first published. Only a published course can be given to anyone. */
  publishedAt: timestamp("published_at", { withTimezone: true }),
  publishedBy: uuid("published_by"),
  /** 0179: the Tendline course this is a copy of, and which version (LMS-10). */
  platformCourseId: uuid("platform_course_id"),
  platformVersion: integer("platform_version"),
});

/** LMS-05 (0179): what is being written. Learners never see it. */
export const courseDrafts = app.table("course_drafts", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  courseId: uuid("course_id").notNull(),
  doc: jsonb("doc").$type<CourseDoc>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** LMS-06 (0179): a video, PDF, picture or captions file of a course, and how far an upload is. */
export const courseFiles = app.table("course_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  courseId: uuid("course_id").notNull(),
  kind: text("kind", { enum: COURSE_FILE_KINDS }).notNull(),
  state: text("state", { enum: COURSE_FILE_STATES }).notNull(),
  error: text("error", { enum: COURSE_FILE_ERRORS }),
  contentType: text("content_type"),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  seconds: integer("seconds"),
  width: integer("width"),
  height: integer("height"),
  blobKey: text("blob_key").notNull(),
  parts: integer("parts"),
  received: integer("received").array().notNull().default(sql`'{}'`),
  replaces: uuid("replaces"),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  /** When the last part of an upload arrived (0182). */
  touchedAt: timestamp("touched_at", { withTimezone: true }).notNull().defaultNow(),
  /** SHA-256 of a video's first megabyte, in hex: the same file when an upload goes on (0182). */
  fingerprint: text("fingerprint"),
});

/** One lesson of a course: a video, a PDF or a written page, with captions and questions. */
export const courseLessons = app.table("course_lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  courseId: uuid("course_id").notNull(),
  key: text("key").notNull(),
  position: integer("position").notNull(),
  kind: text("kind", { enum: LESSON_KINDS }).notNull(),
  title: jsonb("title").$type<Localized>().notNull(),
  summary: jsonb("summary").$type<Partial<Localized>>().notNull().default({}),
  minutes: integer("minutes"),
  /** The video or PDF. All three are null for a written page (0179). */
  fileKey: text("file_key"),
  contentType: text("content_type"),
  sizeBytes: bigint("size_bytes", { mode: "number" }),
  captions: text("captions").array().$type<CaptionLanguage[]>().notNull().default(sql`'{}'`),
  /** 0179: where each captions file and each picture is stored, and a written page's blocks. */
  captionKeys: jsonb("caption_keys").$type<Partial<Record<CaptionLanguage, string>>>().notNull().default({}),
  mediaKeys: jsonb("media_keys").$type<Record<string, string>>().notNull().default({}),
  body: jsonb("body").$type<LessonBody>(),
  quiz: jsonb("quiz").$type<QuizQuestion[]>().notNull().default([]),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

/** LMS-02, PORTAL-04: a course assigned to a client's contact. */
export const courseEnrollments = app.table("course_enrollments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  courseId: uuid("course_id").notNull(),
  clientId: uuid("client_id"),
  contactId: uuid("contact_id"),
  /** Set for a staff member's course, instead of a contact and their client (0037). */
  staffId: uuid("staff_id"),
  assignedBy: uuid("assigned_by"),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  endedBy: uuid("ended_by"),
});

/** A lesson the person finished. Insert only. */
export const lessonCompletions = app.table("lesson_completions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  enrollmentId: uuid("enrollment_id").notNull(),
  lessonId: uuid("lesson_id").notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
});

/** CONTENT-01: an announcement or a library article. The words are in contentVersions (0058). */
export const contentItems = app.table("content_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  kind: text("kind", { enum: CONTENT_KINDS }).notNull(),
  audience: text("audience", { enum: CONTENT_AUDIENCES }).array().notNull(),
  regions: text("regions").array().notNull().default(sql`'{}'`),
  pinned: boolean("pinned").notNull().default(false),
  requireConfirm: boolean("require_confirm").notNull().default(false),
  version: integer("version").notNull().default(1),
  liveVersion: integer("live_version"),
  publishAt: timestamp("publish_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  remindedAt: timestamp("reminded_at", { withTimezone: true }),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** CONTENT-05, CONTENT-06: one saved version of an item, English and maybe Spanish. Rows never change. */
export const contentVersions = app.table("content_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  itemId: uuid("item_id").notNull(),
  version: integer("version").notNull(),
  titleEn: text("title_en").notNull(),
  titleEs: text("title_es"),
  bodyEn: jsonb("body_en").$type<ContentBlock[]>().notNull(),
  bodyEs: jsonb("body_es").$type<ContentBlock[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** CONTENT-05: a picture (WebP) or a PDF uploaded to one item, named by an image or file block (0072). Rows never change. */
export const contentMedia = app.table("content_media", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  itemId: uuid("item_id").notNull(),
  kind: text("kind", { enum: CONTENT_MEDIA_KINDS }).notNull(),
  name: text("name").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  width: integer("width"),
  height: integer("height"),
  blobKey: text("blob_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** CONTENT-03, CONTENT-04: what one staff member read and confirmed. */
/** 0082 (CONTENT-04): a family member or facility contact confirmed a guide in the portal. */
export const contentContactReads = app.table("content_contact_reads", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  itemId: uuid("item_id").notNull(),
  contactId: uuid("contact_id").notNull(),
  clientId: uuid("client_id").notNull(),
  confirmedVersion: integer("confirmed_version").notNull(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }).notNull().defaultNow(),
});

/** CLIENT-02, PORTAL-03: a signer asks for a change to a plan in the portal (migration 0089). */
export const planChangeRequests = app.table("plan_change_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  planId: uuid("plan_id").notNull(),
  signerId: uuid("signer_id").notNull(),
  contactId: uuid("contact_id").notNull(),
  clientId: uuid("client_id").notNull(),
  note: text("note").notNull(),
  askedAt: timestamp("asked_at", { withTimezone: true }).notNull().defaultNow(),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
  answeredBy: uuid("answered_by"),
});

/** 0090 (VISIT-03, APPR-02): a place in the community a client goes, saved from a visit. */
export const clientPlaces = app.table("client_places", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  name: text("name").notNull(),
  lat: numeric("lat", { precision: 9, scale: 6, mode: "number" }).notNull(),
  lng: numeric("lng", { precision: 9, scale: 6, mode: "number" }).notNull(),
  visitId: uuid("visit_id"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** CONTENT-07: the email sent to a portal sign-in when an item for them went live (migration 0086). */
export const contentPortalNotices = app.table("content_portal_notices", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  itemId: uuid("item_id").notNull(),
  userId: uuid("user_id").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contentReads = app.table("content_reads", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  itemId: uuid("item_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  readVersion: integer("read_version").notNull(),
  firstReadAt: timestamp("first_read_at", { withTimezone: true }).notNull().defaultNow(),
  readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  confirmedVersion: integer("confirmed_version"),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
});

/** 0091 (PORTAL-04): a facility's shift roster, kept by its house manager in the portal. */
export const facilityShifts = app.table("facility_shifts", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  facilityId: uuid("facility_id").notNull(),
  contactId: uuid("contact_id").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  createdByContact: uuid("created_by_contact").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0092 (TEN-11, PLAT-10): one row per text sent, for the console's monthly count. No number, no words. */
export const textsSent = app.table("texts_sent", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  kind: text("kind").$type<"sign_in_code">().notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0105 (TEN-11): each agency's stored bytes at the end of each month (its own clock), for the console's Usage page. */
export const storageSnapshots = app.table("storage_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  /** The first day of the month. */
  month: date("month").notNull(),
  bytes: bigint("bytes", { mode: "number" }).notNull(),
  takenAt: timestamp("taken_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0130 (RPT-01, D-69): a schedule of clinical reports on a client: which template, who writes it, and how often. */
export const reportDeadlines = app.table("report_deadlines", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  templateId: uuid("template_id").notNull(),
  writerId: uuid("writer_id").notNull(),
  firstDue: date("first_due").notNull(),
  everyMonths: integer("every_months"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  endedBy: uuid("ended_by"),
});

/** 0130 (RPT-02): one report due on a day; met when a plan of its kind for the client is made final. */
export const reportsDue = app.table("reports_due", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  deadlineId: uuid("deadline_id").notNull(),
  clientId: uuid("client_id").notNull(),
  dueOn: date("due_on").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
  metPlanId: uuid("met_plan_id"),
  metAt: timestamp("met_at", { withTimezone: true }),
});

/** 0120 (SCHED-01): the rule a repeating booking was made from. Its visits carry series_id. */
export const visitSeries = app.table("visit_series", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  authorizationId: uuid("authorization_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  weekdays: smallint("weekdays").array().notNull(),
  everyWeeks: smallint("every_weeks").notNull(),
  firstDay: date("first_day").notNull(),
  untilDay: date("until_day"),
  visitCount: smallint("visit_count"),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** 0198 (VISIT-38, D-180): visits booked together, one after another, for several individuals at one location. Its visits carry group_id. */
export const visitGroups = app.table("visit_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  facilityId: uuid("facility_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
});

/** 0120 (SCHED-03): the weekly hours a person can work, on the agency's clock (D-80). */
export const staffAvailability = app.table("staff_availability", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  weekday: smallint("weekday").notNull(),
  starts: time("starts").notNull(),
  ends: time("ends").notNull(),
});

/** 0183 (VISIT-10, D-127): the weekly hours a facility is open, on the agency's clock. None: open at any time. */
export const facilityHours = app.table("facility_hours", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  facilityId: uuid("facility_id").notNull(),
  weekday: smallint("weekday").notNull(),
  starts: time("starts").notNull(),
  ends: time("ends").notNull(),
});

/** 0120 (SCHED-04): the times that suit a client, and the times that do not. */
export const clientAvailability = app.table("client_availability", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  kind: text("kind", { enum: CLIENT_AVAILABILITY_KINDS }).notNull(),
  weekday: smallint("weekday").notNull(),
  starts: time("starts").notNull(),
  ends: time("ends").notNull(),
});

/** 0131 (GOAL-01): a client's goal: what is measured, how, for which service, and its target. */
export const goals = app.table("goals", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  clientId: uuid("client_id").notNull(),
  name: text("name").notNull(),
  measure: text("measure").notNull(),
  method: text("method", { enum: GOAL_METHODS }).notNull(),
  service: text("service", { enum: CLIENT_SERVICES }).notNull(),
  target: numeric("target", { precision: 5, scale: 1, mode: "number" }).notNull(),
  direction: text("direction", { enum: GOAL_DIRECTIONS }).notNull(),
  metAfter: integer("met_after").notNull().default(3),
  status: text("status", { enum: GOAL_STATUSES }).notNull().default("active"),
  /** 0165 (GOAL-06, D-87): the family reads it in the portal while it is active or met. */
  shownToFamily: boolean("shown_to_family").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** 0131 (GOAL-01, GOAL-04): what changed on a goal and when, for its chart. */
export const goalChanges = app.table("goal_changes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  goalId: uuid("goal_id").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  kind: text("kind", { enum: GOAL_CHANGE_KINDS }).notNull(),
  target: numeric("target", { precision: 5, scale: 1, mode: "number" }),
  byId: uuid("by_id"),
});

/** 0131 (GOAL-02): the raw numbers taken for one goal in one visit. */
export const visitGoalData = app.table("visit_goal_data", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  visitId: uuid("visit_id").notNull(),
  goalId: uuid("goal_id").notNull(),
  count: integer("count").notNull().default(0),
  seconds: integer("seconds").notNull().default(0),
  correct: integer("correct").notNull().default(0),
  incorrect: integer("incorrect").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** 0121 (TIME-01, D-70): the agency's kinds of time outside visits. A default kind has a code and reads its name from i18n until renamed. */
export const timeKinds = app.table("time_kinds", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  code: text("code", { enum: DEFAULT_TIME_KINDS }),
  name: text("name"),
  nameEs: text("name_es"),
  earningCode: text("earning_code").notNull(),
  active: boolean("active").notNull().default(true),
  sort: smallint("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0121 (TIME-01 to TIME-04): time a person worked outside visits, approved by a supervisor, paid in the next export. */
export const timeEntries = app.table("time_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  kindId: uuid("kind_id").notNull(),
  clientId: uuid("client_id"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  note: text("note"),
  status: text("status", { enum: TIME_ENTRY_STATUSES }).notNull().default("submitted"),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  payPeriodId: uuid("pay_period_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0132 (SUP-01, D-71): one supervision: who led it, the day, the minutes, individual or group, in person or remote. Staff data. */
export const supervisions = app.table("supervisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  supervisorId: uuid("supervisor_id").notNull(),
  day: date("day").notNull(),
  minutes: integer("minutes").notNull(),
  kind: text("kind", { enum: SUPERVISION_KINDS }).notNull(),
  mode: text("mode", { enum: SUPERVISION_MODES }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

/** 0132 (SUP-01): the people a supervision was for. */
export const supervisionPeople = app.table("supervision_people", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  supervisionId: uuid("supervision_id").notNull(),
  staffId: uuid("staff_id").notNull(),
});

/** 0132 (SUP-01): the client observed and the notes. Client data: a named client's scope narrows it. */
export const supervisionNotes = app.table("supervision_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  supervisionId: uuid("supervision_id").notNull(),
  clientId: uuid("client_id"),
  notes: text("notes"),
});

/** 0122 (PTO-01, D-74): the agency's kinds of time off. A paid kind has an earning code. */
export const timeOffKinds = app.table("time_off_kinds", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  code: text("code", { enum: DEFAULT_TIME_OFF_KINDS }),
  name: text("name"),
  nameEs: text("name_es"),
  paid: boolean("paid").notNull().default(true),
  earningCode: text("earning_code"),
  active: boolean("active").notNull().default(true),
  sort: smallint("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0122 (PTO-01 to PTO-04): a request for whole days, or part of one day, on the agency clock. */
export const timeOff = app.table("time_off", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  kindId: uuid("kind_id").notNull(),
  firstDay: date("first_day").notNull(),
  lastDay: date("last_day").notNull(),
  partStart: time("part_start"),
  partEnd: time("part_end"),
  note: text("note"),
  status: text("status", { enum: TIME_OFF_STATUSES }).notNull().default("requested"),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  /** 0174 (PTO-05, D-112): the hours a whole day off pays on each weekday, Monday first, kept when it is approved. */
  dayHours: numeric("day_hours", { precision: 5, scale: 2, mode: "number" }).array(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0122 (PTO-05): each paid day of approved time off, written once at export. */
export const timeOffPaid = app.table("time_off_paid", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  timeOffId: uuid("time_off_id").notNull(),
  day: date("day").notNull(),
  payPeriodId: uuid("pay_period_id").notNull(),
  hours: numeric("hours", { precision: 5, scale: 2, mode: "number" }).notNull(),
});

/** 0161 (CAL-02): a person's own calendar. token_ref is where the adapter keeps the tokens, never the tokens. */
export const calendarConnections = app.table("calendar_connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  staffId: uuid("staff_id").notNull(),
  provider: text("provider", { enum: CALENDAR_PROVIDERS }).notNull(),
  account: text("account").notNull(),
  tokenRef: text("token_ref").notNull(),
  app: text("app", { enum: CALENDAR_APPS }).notNull(),
  state: text("state", { enum: CALENDAR_STATES }).notNull().default("connected"),
  problem: text("problem", { enum: CALENDAR_PROBLEMS }),
  connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  syncedAt: timestamp("synced_at", { withTimezone: true }),
  busyUntil: timestamp("busy_until", { withTimezone: true }),
});

/** 0162 (CAL-03): one event Tendline keeps in a calendar, by the item it came from. */
export const calendarEventLinks = app.table("calendar_event_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  connectionId: uuid("connection_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  sourceKind: text("source_kind", { enum: CALENDAR_SOURCE_KINDS }).notNull(),
  sourceId: uuid("source_id").notNull(),
  eventId: text("event_id").notNull(),
  fingerprint: text("fingerprint").notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
});

/** 0194 (PLAT-13, D-176): the last column matches of an import, per kind. Column names and codes only, never a cell. */
export const importMatches = app.table("import_matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: tenantId(),
  kind: text("kind", { enum: IMPORT_KINDS }).notNull(),
  matches: jsonb("matches").$type<ImportMap>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});
