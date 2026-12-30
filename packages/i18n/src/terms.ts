// The words for every fixed list in @tendline/contracts, in English and Spanish.
// A screen shows a value through these, never through its own copy of the list.

import type {
  ReportEmailEvery,
  MissedReason,
  VisitPinState,
  ContentKind,
  ContentAudience,
  ContentStatus,
  ContentView,
  ContentBlockKind,
  ContentConfirmView,
  CardEndReason,
  CardReplaceReason,
  CaseRole,
  ContactMethod,
  DocumentKind,
  StaffDocumentKind,
  ChecklistKind,
  ChecklistWho,
  ImportKind,
  ContactRelationship,
  ClientTab,
  RenewalRequestStatus,
  AuditAction,
  AuditEntity,
  AuditSource,
  AuditView,
  HolidayCopySkip,
  HolidayPolicy,
  MileageStart,
  PayrollLayout,
  DomainKind,
  NoteFieldKind,
  NoteLock,
  ManualReason,
  RoleCapability,
  AccessLevel,
  AccessScope,
  ClientScope,
  ReferralSource,
  ReferralStatus,
  ReferralUrgency,
  ReferralRisk,
  ReferralContactHow,
  ReferralContactWho,
  ReferralNextStep,
  ReferralReason,
  LivingSituation,
  GuardianRole,
  ReferralView,
  ApprovalDecision,
  CrisisCallView,
  TaskRepeat,
  TaskState,
  QuestionView,
  IncidentKindCode,
  IncidentView,
  SirAgency,
  SirAnswer,
  SirHow,
  SpecialReportState,
  SirInjury,
  SirKind,
  SirPart,
  CrisisConcern,
  CrisisOutcome,
  FollowUpKind,
  ApprovalView,
  ClientService,
  CheckInMethod,
  ClientStatus,
  InvoiceMethod,
  Language,
  PlanStatus,
  PlanType,
  PlanView,
  ServiceUnit,
  SignerRole,
  SignMethod,
  StaffRole,
  UnitRounding,
  UnitsPeriod,
  VisitCheck,
  VisitFlagCode,
  ServiceLogPlace,
  VisitLocation,
  ExpenseCategory,
  FacilitySessionStatus,
  PartnerPayer,
  SessionOutcome,
  FacilityType,
  VisitStage, VisitStep,
  VisitStatus,
  VisitPageView,
  VisitView,
  WorksheetGrouping,
  BillingHoldReason,
  BillingState,
  PrivateInvoiceStatus,
  PrivateInvoiceView,
  PrivatePayUnit,
  ReportName,
  ReportDueState,
  GoalMethod,
  SupervisionKind,
  SupervisionMode,
  SupervisionState,
  MySupervisionState,
  GoalStatus,
  GoalDirection,
  GoalChangeKind,
  SignInState,
  NotificationKind,
  SiteImageSlot,
  WebsiteBlockKind,
  Audience,
  JobSchedule,
  TestimonialRole,
  MessageTopic,
  DefaultTimeKind,
  DefaultTimeOffKind,
  TimeOffStatus,
  TimeOffReviewView,
  CalendarProblem,
  CalendarProvider,
  CalendarSourceKind,
  CalendarState,
  TimeEntryStatus,
  TimeReviewView,
  Weekday,
  ClientAvailabilityKind,
  SeriesSkipReason,
  VisitChangeScope,
  SeriesEnd,
} from "@tendline/contracts";
import type { Lang } from "./index.ts";

export interface Terms {
  staffRole: Record<StaffRole, string>;
  clientStatus: Record<ClientStatus, string>;
  /** CLIENT-04: why a card stopped working. */
  cardEndReason: Record<CardEndReason, string>;
  /** What staff pick when they replace a card. */
  cardReplaceReason: Record<CardReplaceReason, string>;
  /** Short, for tables: "FBS". */
  service: Record<ClientService, string>;
  /** Full, for sentences and forms: "Focus Based Services". */
  serviceLong: Record<ClientService, string>;
  unit: Record<ServiceUnit, string>;
  /** After an amount: "$96.20 per hour". */
  unitPer: Record<ServiceUnit, string>;
  /** How one unit of a service is counted, as a sentence. */
  unitRule: Record<ServiceUnit, string>;
  /** Short, for a choice: "Paper invoice". */
  invoiceMethod: Record<InvoiceMethod, string>;
  grouping: Record<WorksheetGrouping, string>;
  rounding: Record<UnitRounding, string>;
  /** D-177: how a Regional Center writes the units on an authorization. */
  unitsPeriod: Record<UnitsPeriod, string>;
  language: Record<Language, string>;
  visitStatus: Record<VisitStatus, string>;
  /** D-168: where a visit stands, from booked to billed. */
  visitStage: Record<VisitStage, string>;
  visitStep: Record<VisitStep, string>;
  /** What a screen reader hears after a step. */
  visitStepState: Record<"done" | "next" | "later", string>;
  /** The step line itself. */
  visitStepLine: string;
  /** D-169: the status filter of Visits, the same words in the office and the consultant app, and why a choice of it is empty. */
  visitPageView: Record<VisitPageView, string>;
  visitPageViewEmpty: Record<VisitPageView, string>;
  visitView: Record<VisitView, string>;
  /** The colour key on the Visits map. */
  visitPinState: Record<VisitPinState, string>;
  /** CONTENT-01 to CONTENT-08: news and library. */
  contentKind: Record<ContentKind, string>;
  contentAudience: Record<ContentAudience, string>;
  contentStatus: Record<ContentStatus, string>;
  contentView: Record<ContentView, string>;
  contentBlock: Record<ContentBlockKind, string>;
  contentConfirmView: Record<ContentConfirmView, string>;
  visitLocation: Record<VisitLocation, string>;
  /** VISIT-26: the places on a service log. */
  serviceLogPlace: Record<ServiceLogPlace, string>;
  facilityType: Record<FacilityType, string>;
  facilitySessionStatus: Record<FacilitySessionStatus, string>;
  /** D-111: what happened to a session nobody checked in to. */
  sessionOutcome: Record<SessionOutcome, string>;
  /** D-111: who pays for sessions at a place. */
  partnerPayer: Record<PartnerPayer, string>;
  /** The check a flagged visit failed, as a short phrase: "Outside the address radius". */
  visitFlag: Record<VisitFlagCode, string>;
  /** The same check as a badge: one word, two at most (D-62). The long phrase stays in the row or the record. */
  visitFlagShort: Record<VisitFlagCode, string>;
  /** PLAT-04: what a notice says. A credential's takes the days left. */
  notification: Record<NotificationKind, (days: number | null) => string>;
  /** PLAT-04: what a notice is about, one or two words, first on its second line: "Referral · Vang, Itzel". */
  notificationAbout: Record<NotificationKind, string>;
  /** The checks on a visit record: "Card", "Location". */
  visitCheck: Record<VisitCheck, string>;
  checkInMethod: Record<CheckInMethod, string>;
  /** Why a consultant checked in by hand, as a choice: "The binder isn’t here". */
  manualReason: Record<ManualReason, string>;
  /** VISIT-01 (D-55): why a visit was missed, as a choice: "Client not home". */
  missedReason: Record<MissedReason, string>;
  expenseCategory: Record<ExpenseCategory, string>;
  /** What each check looks at, in one sentence. */
  visitCheckAsks: Record<VisitCheck, string>;
  /** Why a view of the visits page is empty. */
  visitViewEmpty: Record<VisitView, string>;
  approvalView: Record<ApprovalView, string>;
  /** Why a view of the approvals page is empty. */
  approvalViewEmpty: Record<ApprovalView, string>;
  approvalDecision: Record<ApprovalDecision, string>;
  /** The heading of the approvals table's last column, which changes with the view. */
  approvalReasonHeading: Record<ApprovalView, string>;
  /** Short, for a table cell or a choice: "Crisis plan". */
  planType: Record<PlanType, string>;
  /** For the plans page's type filter: "Crisis plans". */
  planTypePlural: Record<PlanType, string>;
  planStatus: Record<PlanStatus, string>;
  planView: Record<PlanView, string>;
  /** Why a view of the plans page is empty. */
  planViewEmpty: Record<PlanView, string>;
  signerRole: Record<SignerRole, string>;
  signMethod: Record<SignMethod, string>;
  crisisOutcome: Record<CrisisOutcome, string>;
  /** CRISIS-02: what is happening on a call. */
  crisisConcern: Record<CrisisConcern, string>;
  followUpKind: Record<FollowUpKind, string>;
  crisisCallView: Record<CrisisCallView, string>;
  /** TASK-02: how a task repeats. */
  taskRepeat: Record<TaskRepeat, string>;
  /** TASK-03: where a task stands, as a badge (D-62). */
  taskState: Record<TaskState, string>;
  /** CONTENT-10: the views over questions to the office. */
  questionView: Record<QuestionView, string>;
  /** Why a view of questions is empty. */
  questionViewEmpty: Record<QuestionView, string>;
  /** QA-01: the kinds every agency starts with. */
  incidentKind: Record<IncidentKindCode, string>;
  /** QA-02: the views over incidents. */
  incidentView: Record<IncidentView, string>;
  /** Why a view of incidents is empty. */
  incidentViewEmpty: Record<IncidentView, string>;
  /** D-102: "Did any of these happen?" on an incident report. */
  sirAnswer: Record<SirAnswer, string>;
  /** D-102: how a special report went to the center. */
  sirHow: Record<SirHow, string>;
  /** D-102: other agencies told about a special incident. */
  sirAgency: Record<SirAgency, string>;
  specialReportState: Record<SpecialReportState, string>;
  /** D-102: the kinds of special incident, the serious injuries, and the parts of the written report. */
  sirKind: Record<SirKind, string>;
  sirInjury: Record<SirInjury, string>;
  sirPart: Record<SirPart, string>;
  clientTab: Record<ClientTab, string>;
  /** AUTH-06: where a renewal request stands. */
  renewalRequestStatus: Record<RenewalRequestStatus, string>;
  caseRole: Record<CaseRole, string>;
  contactRelationship: Record<ContactRelationship, string>;
  contactMethod: Record<ContactMethod, string>;
  documentKind: Record<DocumentKind, string>;
  /** STAFF-05. */
  staffDocumentKind: Record<StaffDocumentKind, string>;
  /** STAFF-06. */
  checklist: Record<ChecklistKind, string>;
  checklistWho: Record<ChecklistWho, string>;
  /** PLAT-13. */
  importKind: Record<ImportKind, string>;
  /** WEB-08: the places for an image on the agency's website. */
  siteImageSlot: Record<SiteImageSlot, string>;
  /** WEB-10: the home page sections an agency can turn on, order and fill. */
  websiteBlock: Record<WebsiteBlockKind, string>;
  /** WEB-10: who the "who are you" section speaks to, as the visitor says it. */
  audience: Record<Audience, string>;
  /** WEB-11: how much a role works. */
  jobSchedule: Record<JobSchedule, string>;
  /** WEB-15: who said a testimonial. */
  testimonialRole: Record<TestimonialRole, string>;
  /** WEB-16: what a website message is about. */
  messageTopic: Record<MessageTopic, string>;
  /** Why a view of the calls page is empty. */
  crisisCallViewEmpty: Record<CrisisCallView, string>;
  referralSource: Record<ReferralSource, string>;
  referralStatus: Record<ReferralStatus, string>;
  referralUrgency: Record<ReferralUrgency, string>;
  /** REF-02: what happened lately, as a coordinator ticks it. */
  referralRisk: Record<ReferralRisk, string>;
  /** The same, as a badge on the referral (D-62). */
  referralRiskShort: Record<ReferralRisk, string>;
  livingSituation: Record<LivingSituation, string>;
  guardianRole: Record<GuardianRole, string>;
  referralView: Record<ReferralView, string>;
  /** D-117: what comes next for a referral, as a thing to do. */
  referralNextStep: Record<ReferralNextStep, string>;
  referralContactHow: Record<ReferralContactHow, string>;
  referralContactWho: Record<ReferralContactWho, string>;
  /** REF-05 (D-117): why a referral waits or was declined. */
  referralReason: Record<ReferralReason, string>;
  billingHold: Record<BillingHoldReason, string>;
  billingState: Record<BillingState, string>;
  payUnit: Record<PrivatePayUnit, string>;
  privateInvoiceStatus: Record<PrivateInvoiceStatus, string>;
  privateInvoiceView: Record<PrivateInvoiceView, string>;
  /** Why a view of the private-pay list is empty. */
  privateInvoiceViewEmpty: Record<PrivateInvoiceView, string>;
  report: Record<ReportName, string>;
  /** A report's name as a tab: one or two words. */
  reportShort: Record<ReportName, string>;
  /** DASH-05: how often a report is emailed. */
  reportEmailEvery: Record<ReportEmailEvery, string>;
  /** The question each report answers, under its title. */
  reportAbout: Record<ReportName, string>;
  /** Why a view of the referrals page is empty. */
  referralViewEmpty: Record<ReferralView, string>;
  /** Why "Copy last year" leaves a holiday out. */
  holidayCopySkip: Record<HolidayCopySkip, string>;
  /** PLAT-07: what may be booked on a holiday. */
  holidayPolicy: Record<HolidayPolicy, string>;
  /** EXP-01: where the day's first trip starts. */
  mileageStart: Record<MileageStart, string>;
  payrollLayout: Record<PayrollLayout, string>;
  payrollLayoutNote: Record<PayrollLayout, string>;
  /** What each start means for the day's first trip. */
  mileageStartNote: Record<MileageStart, string>;
  /** TEN-03: what each of the agency's web addresses serves. */
  domainKind: Record<DomainKind, string>;
  /** VISIT-07: the kinds of field a clinical note can have. */
  noteFieldKind: Record<NoteFieldKind, string>;
  /** VISIT-07: why a clinical note can't be changed now, as one sentence. */
  noteLock: Record<NoteLock, string>;
  /** PLAT-01: the rows of the roles table. */
  roleCapability: Record<RoleCapability, string>;
  accessLevel: Record<AccessLevel, string>;
  /** What an access level is narrowed to. */
  accessScope: Record<AccessScope, string>;
  /** Whose clients a role sees. */
  clientScope: Record<ClientScope, string>;
  /** The same, short enough for a line under a person's roles in a table. */
  clientScopeShort: Record<ClientScope, string>;
  /** PLAT-03: what an audit entry records, in the past tense. */
  auditAction: Record<AuditAction, string>;
  /** The kind of record an audit entry is about. */
  auditEntity: Record<AuditEntity, string>;
  auditView: Record<AuditView, string>;
  auditSource: Record<AuditSource, string>;
  signInState: Record<SignInState, string>;
  /** RPT-02: where a due report stands, as a one- or two-word badge. */
  reportDueState: Record<ReportDueState, string>;
  /** SCHED-03: days of the week, 1 Monday to 7 Sunday. */
  weekday: Record<Weekday, string>;
  /** The same, short, for a week laid out in a row. */
  weekdayShort: Record<Weekday, string>;
  /** SCHED-04: a client's times. A badge: one or two words. */
  clientAvailabilityKind: Record<ClientAvailabilityKind, string>;
  /** SCHED-02: why a date in a repeating booking was not booked. */
  seriesSkipReason: Record<SeriesSkipReason, string>;
  /** SCHED-01: one visit, or it and the later ones in its series. */
  visitChangeScope: Record<VisitChangeScope, string>;
  /** SCHED-01: how a repeating booking ends. */
  seriesEnd: Record<SeriesEnd, string>;
  /** GOAL-01: how a goal is measured. */
  goalMethod: Record<GoalMethod, string>;
  /** GOAL-01: a goal's state, as a one-word badge. */
  goalStatus: Record<GoalStatus, string>;
  /** GOAL-01: an active goal whose last values met its target; the BCBA has not closed it. */
  goalReached: string;
  /** GOAL-01: which side of the target counts as reached. */
  goalDirection: Record<GoalDirection, string>;
  /** GOAL-04: a change marked on the chart. */
  goalChange: Record<GoalChangeKind, string>;
  /** GOAL-03: the unit a value prints with, right after the number: "%", " min", "/h" or "". */
  goalUnit: Record<GoalMethod, string>;
  /** GOAL-05: "Sep 1, 2026 to Dec 17, 2026". */
  goalPeriodRange: (from: string, to: string) => string;
  /** TIME-01: Tendline's default kinds of time outside visits, until an agency renames one. */
  timeKind: Record<DefaultTimeKind, string>;
  /** TIME-03: an entry's state. A badge: one or two words. */
  timeEntryStatus: Record<TimeEntryStatus, string>;
  /** TIME-03: the review list's views. */
  timeReviewView: Record<TimeReviewView, string>;
  /** SUP-01: one person or several. */
  supervisionKind: Record<SupervisionKind, string>;
  /** SUP-01: where it happened. */
  supervisionMode: Record<SupervisionMode, string>;
  /** SUP-03: a person's month against the target. A badge: one or two words. */
  supervisionState: Record<SupervisionState, string>;
  /** SUP-03 (D-85): a consultant's own month, in the consultant app. A badge: one or two words. */
  mySupervisionState: Record<MySupervisionState, string>;
  /** PTO-01: Tendline's default kinds of time off, until the agency renames one. */
  timeOffKind: Record<DefaultTimeOffKind, string>;
  /** PTO-02: a request's state. A badge: one or two words. */
  timeOffStatus: Record<TimeOffStatus, string>;
  /** PTO-02: the review list's views. */
  timeOffReviewView: Record<TimeOffReviewView, string>;
  /** CAL-04: an event's title in a person's calendar: the kind only, never a client. */
  calendarEventKind: Record<CalendarSourceKind, string>;
  /** CAL-05: the calendar providers. */
  calendarProvider: Record<CalendarProvider, string>;
  /** CAL-02: where a connection stands. A badge: one or two words. */
  calendarState: Record<CalendarState, string>;
  /** CAL-02: why a connection needs attention, and what to do. */
  calendarProblem: Record<CalendarProblem, string>;
}

const en: Terms = {
  staffRole: {
    owner: "Owner",
    operations: "Operations",
    billing: "Billing",
    bcba: "BCBA",
    consultant: "Consultant",
    crisis: "Crisis line",
  },
  clientStatus: { active: "Active", on_hold: "On hold", discharged: "Discharged" },
  cardEndReason: { lost: "Lost", damaged: "Damaged", discharged: "Individual discharged", reissued: "Replaced" },
  cardReplaceReason: { lost: "Lost", damaged: "Damaged", reissued: "Another reason" },
  service: { crisis: "Crisis", fbs: "FBS", consulting: "Consulting", training: "Training" },
  serviceLong: {
    crisis: "Crisis behavior management",
    fbs: "Focus Based Services",
    consulting: "Behavior consulting",
    training: "Training",
  },
  unit: { "15min": "15 min", hour: "Hour", day: "Day", visit: "Visit" },
  unitPer: { "15min": "per 15 minutes", hour: "per hour", day: "per day", visit: "per visit" },
  unitRule: {
    "15min": "One unit is 15 minutes of verified visit time.",
    hour: "One unit is an hour of verified visit time.",
    day: "One unit is a day with a verified visit.",
    visit: "One unit is one verified visit.",
  },
  invoiceMethod: { ebilling: "DDS eBilling", paper: "Paper invoice" },
  grouping: { client_authorization: "Per authorization, by individual", client: "Per individual", service: "Per authorization, by service" },
  rounding: { per_visit: "Each visit, to the unit", per_month: "The whole month, to the unit" },
  unitsPeriod: { month: "For each month", total: "For all the dates together" },
  language: {
    en: "English",
    es: "Spanish",
    ar: "Arabic",
    hy: "Armenian",
    km: "Khmer (Cambodian)",
    yue: "Cantonese",
    cmn: "Mandarin",
    fa: "Farsi",
    hi: "Hindi",
    hmn: "Hmong",
    ja: "Japanese",
    ko: "Korean",
    lo: "Lao",
    ium: "Mien",
    pa: "Punjabi",
    pt: "Portuguese",
    ru: "Russian",
    tl: "Tagalog",
    th: "Thai",
    uk: "Ukrainian",
    vi: "Vietnamese",
    ase: "American Sign Language",
  },
  visitStatus: {
    scheduled: "Scheduled",
    in_progress: "In progress",
    submitted: "In review",
    approved: "Approved",
    sent_back: "Sent back",
    billed: "Billed",
    locked: "Locked",
    cancelled: "Cancelled",
    missed: "Missed",
  },
  visitStep: { booked: "Booked", checked_in: "Checked in", checked_out: "Checked out", typed: "Times typed", submitted: "Submitted", approved: "Approved", billed: "Billed" },
  visitStepState: { done: "done", next: "next", later: "not yet" },
  visitStepLine: "Steps of the visit",
  visitStage: { booked: "Booked", late: "Late", now: "In progress", log: "Log to write", review: "In review", sent_back: "Sent back", approved: "Approved", billed: "Billed", missed: "Missed", cancelled: "Cancelled" },
  visitPageView: { all: "All", booked: "Booked", now: "In progress", todo: "Log to write", review: "In review", sent_back: "Sent back", approved: "Approved", auto: "Auto-approved", billed: "Billed", missed: "Missed", cancelled: "Cancelled" },
  visitPageViewEmpty: {
    all: "A visit shows here once it is booked.",
    booked: "No visit is still to come.",
    now: "Nobody is checked in to a visit now.",
    todo: "Every visit that happened has a submitted log.",
    review: "Every submitted log has been reviewed.",
    sent_back: "No log is waiting for a consultant to fix it.",
    approved: "A visit shows here once its log is approved.",
    auto: "No log was approved automatically in the last 7 days.",
    billed: "A visit shows here once it is on an invoice.",
    missed: "No visit was marked missed.",
    cancelled: "No visit was cancelled.",
  },
  visitView: { all: "All", attention: "Needs attention", upcoming: "Upcoming", done: "Done", cancelled: "Cancelled" },
  visitPinState: { verified: "Verified", in_progress: "In progress", review: "Needs review", other: "Not verified" },
  contentKind: { announcement: "Announcement", article: "Library" },
  contentAudience: { owner: "Owners", operations: "Operations", billing: "Billing", bcba: "BCBAs", consultant: "Consultants", crisis: "Crisis line", family: "Families", facility: "Facility staff", public: "Public website" },
  contentStatus: { draft: "Draft", scheduled: "Scheduled", live: "Published", ended: "Ended", archived: "Taken down" },
  contentView: { all: "Everything", announcement: "Announcements", article: "Library", draft: "Drafts" },
  contentBlock: { heading: "Heading", text: "Text", list: "List", link: "Link", image: "Image", file: "File" },
  contentConfirmView: { not_yet: "Not confirmed", confirmed: "Confirmed", all: "Everyone" },
  visitLocation: { home: "Home", community: "Community", facility: "Facility" },
  serviceLogPlace: { home: "Home", facility: "Facility", on_site: "On-Site", community_outing: "Community Outing", telephone: "Telephone", telehealth: "Telehealth", office: "Office", other: "Other" },
  facilityType: { group_home: "Group home", day_program: "Day program", supported_living: "Supported living", other: "Other" },
  facilitySessionStatus: { scheduled: "Booked", in_progress: "In progress", done: "Done", cancelled: "Cancelled" },
  sessionOutcome: { held: "It took place", not_held: "It did not take place", moved: "It moved to another day" },
  partnerPayer: { nobody: "Nobody yet", self: "This partner", other: "Another customer" },
  notification: {
    authorization_ending: () => "Authorization ends within 30 days",
    authorization_units_low: () => "Authorization is low on units",
    credential_expiring: (days) => (days ? `Credential expires in ${days} days` : "Credential expires soon"),
    referral_due_soon: () => "Referral needs an answer within 4 hours",
    referral_overdue: () => "Referral is past its answer time",
    referral_next_step: () => "Today is the day for a referral's next step",
    visit_sent_back: () => "Visit sent back to you",
    card_inactive_scan: () => "A turned-off visit code was scanned at check-in",
    card_far_scans: () => "A visit code was scanned far from the individual’s home 3 times in 30 days",
    card_reprint_needed: () => "A visit was checked in by hand without the visit code. Print the code again",
    records_due: () => "A discharged individual’s records are past their keep-until date",
    content_reminder: () => "An item in News and library needs your confirmation",
    content_published: () => "New in News and library",
    task_assigned: () => "A task was assigned to you",
    task_overdue: () => "A task of someone you supervise is overdue",
    task_moved: () => "A task you gave has a new due day",
    report_due: (days) => (days === null ? "A report is due soon" : days === 0 ? "A report is due today" : days === 1 ? "A report is due tomorrow" : `A report is due in ${days} days`),
    report_late: () => "A report is past its due date",
    question_asked: () => "A question came in for the office",
    question_answered: () => "The office answered your question",
    time_sent_back: () => "Time you logged was sent back to you",
    incident_reported: () => "An incident was reported",
    incident_reviewed: () => "Your incident report was reviewed",
    time_off_approved: () => "Your time off was approved",
    time_off_declined: () => "Your time off was declined",
    message_received: () => "You have a new message",
    course_given: () => "You have a new course",
  },
  notificationAbout: {
    authorization_ending: "Authorization",
    authorization_units_low: "Authorization",
    credential_expiring: "Credential",
    referral_due_soon: "Referral",
    referral_overdue: "Referral",
    referral_next_step: "Referral",
    visit_sent_back: "Visit",
    card_inactive_scan: "Visit code",
    card_far_scans: "Visit code",
    card_reprint_needed: "Visit code",
    records_due: "Records",
    content_reminder: "News",
    content_published: "News",
    task_assigned: "Task",
    task_overdue: "Task",
    task_moved: "Task",
    report_due: "Report",
    report_late: "Report",
    question_asked: "Question",
    question_answered: "Question",
    time_sent_back: "Other work",
    incident_reported: "Incident",
    incident_reviewed: "Incident",
    time_off_approved: "Time off",
    time_off_declined: "Time off",
    message_received: "Message",
    course_given: "Course",
  },
  visitFlag: {
    CARD_MISMATCH: "Visit code belongs to another individual",
    CARD_INACTIVE: "Visit code is no longer active",
    OUTSIDE_RADIUS: "Checked in away from the address",
    LOW_GPS_ACCURACY: "Location too rough to check",
    OUTSIDE_AUTH_DATES: "Outside the authorization dates",
    UNITS_EXCEEDED: "Goes past the authorized units",
    OFF_SCHEDULE: "Far from the scheduled time",
    DURATION_UNUSUAL: "Not the usual length",
    MANUAL_CHECKIN: "Code not scanned: manual check-in",
    CLOCK_SKEW: "Phone clock was wrong",
    MILEAGE_EDITED: "Miles changed by hand",
    NO_LOCATION: "No location recorded",
    NO_ADDRESS_POINT: "Address not on the map",
    TIMES_TYPED: "Times typed by hand: nobody checked in",
  },
  visitFlagShort: {
    CARD_MISMATCH: "Wrong code",
    CARD_INACTIVE: "Code off",
    OUTSIDE_RADIUS: "Off site",
    LOW_GPS_ACCURACY: "Rough location",
    OUTSIDE_AUTH_DATES: "Outside dates",
    UNITS_EXCEEDED: "Over units",
    OFF_SCHEDULE: "Off schedule",
    DURATION_UNUSUAL: "Odd length",
    MANUAL_CHECKIN: "Manual check-in",
    CLOCK_SKEW: "Clock wrong",
    MILEAGE_EDITED: "Miles edited",
    NO_LOCATION: "No location",
    NO_ADDRESS_POINT: "Not mapped",
    TIMES_TYPED: "Times typed",
  },
  visitCheck: { card: "Visit code", location: "Location", time: "Time", authorization: "Authorization" },
  checkInMethod: { qr: "Code scan", manual: "Manual", nfc: "Card tap", site: "At the facility", typed: "Typed times" },
  expenseCategory: { parking: "Parking", tolls: "Tolls", supplies: "Supplies", meal: "Meal", other: "Other" },
  manualReason: {
    card_missing: "The binder isn’t here",
    code_unreadable: "The code won’t scan",
    camera_broken: "My camera isn’t working",
    other: "Something else",
  },
  missedReason: {
    not_home: "Individual not home",
    late_cancel: "Cancelled too late",
    client_ill: "Individual sick",
    staff_unable: "Staff could not come",
    other: "Something else",
  },
  visitCheckAsks: {
    card: "Was the individual's visit code scanned at the visit?",
    location: "Was the phone near the address on file?",
    time: "Did the visit start near its time and last a usual length?",
    authorization: "Is the day inside the authorization, with units left?",
  },
  visitViewEmpty: {
    all: "Nothing is booked for this day.",
    attention: "Every visit so far has checked in and passed its checks.",
    upcoming: "Every visit booked for this day has started.",
    done: "No visit has been finished and sent for review yet.",
    cancelled: "No visit was cancelled on this day.",
  },
  approvalView: { review: "To review", todo: "Not submitted", sent_back: "Sent back", approved: "Approved", auto: "Auto-approved", all: "All service logs" },
  approvalViewEmpty: {
    review: "Every submitted visit has been reviewed.",
    todo: "Every visit that happened has a submitted log.",
    sent_back: "No visit is waiting for a consultant to fix it.",
    approved: "A service log shows here once it is approved.",
    auto: "No visit was approved automatically in the last 7 days.",
    all: "A visit shows here once its consultant checks out.",
  },
  approvalDecision: { approved: "Approved", auto_approved: "Approved automatically", sent_back: "Sent back", reopened: "Reopened for review" },
  approvalReasonHeading: { review: "Why it needs review", todo: "Status", sent_back: "What needs fixing", approved: "Status", auto: "Checks", all: "Status" },
  planType: { crisis: "Crisis plan", deescalation: "De-escalation guide", fbs: "FBS plan", assessment: "Assessment", progress_report: "Progress report" },
  planTypePlural: { crisis: "Crisis plans", deescalation: "De-escalation guides", fbs: "FBS plans", assessment: "Assessments", progress_report: "Progress reports" },
  planStatus: { draft: "Draft", signing: "Signing", final: "Final", superseded: "Replaced" },
  planView: { action: "Needs action", due: "Due for review", drafts: "Drafts", all: "All plans" },
  planViewEmpty: {
    action: "No plan is being written or waiting for signatures.",
    due: "No final plan reaches its review date in the next 30 days.",
    drafts: "No plan is being written.",
    all: "No plans yet. Start one from a template with New plan.",
  },
  signerRole: { bcba: "BCBA", supervisor: "Clinical supervisor", guardian: "Guardian", facility: "Facility", consultant: "Consultant", other: "Other" },
  signMethod: { in_app: "Signed in the app", paper: "Signed on paper", portal: "Signed in the portal" },
  crisisOutcome: {
    calmed: "Calmed by phone",
    coached: "Staff or family coached",
    returned: "Individual returned or found",
    emergency: "911 called",
    other: "Other",
  },
  crisisConcern: {
    elopement: "Elopement",
    harm_others: "Aggression toward others",
    self_harm: "Self-injury",
    property: "Property destruction",
    other: "Something else",
  },
  followUpKind: { none: "None", visit: "Visit", task: "Task" },
  crisisCallView: { open: "Open follow-ups", all: "All calls" },
  taskRepeat: { none: "Does not repeat", daily: "Every day", weekly: "Every week", monthly: "Every month" },
  taskState: { overdue: "Overdue", due_soon: "Due soon", open: "Open", done: "Done" },
  questionView: { mine: "My questions", open: "Waiting", answered: "Answered", all: "All" },
  questionViewEmpty: {
    mine: "You have not asked the office anything yet.",
    open: "Every question has an answer.",
    answered: "No question has an answer yet.",
    all: "Nobody has asked the office anything yet.",
  },
  incidentKind: {
    injury: "Injury",
    restraint: "Restraint",
    police: "Police called",
    hospital: "Hospital or ER",
    property_damage: "Property damage",
    medication: "Medication",
    complaint: "Complaint",
    other: "Other",
  },
  incidentView: { waiting: "Waiting", reviewed: "Reviewed", all: "All", mine: "Reported by me" },
  incidentViewEmpty: {
    waiting: "No incident is waiting for review.",
    reviewed: "No incident is reviewed yet.",
    all: "No incidents to show.",
    mine: "You have not reported an incident.",
  },
  sirAnswer: {
    police: "Police were called",
    hospital: "Went to a hospital or ER",
    treated: "A doctor or nurse treated it",
    medication: "Medicine missed or wrong",
    missing: "The individual was missing",
    abuse: "Maybe abuse or neglect",
  },
  sirHow: { phone: "Phone", fax: "Fax", online: "Online form", other: "Other" },
  sirAgency: {
    police: "Police",
    aps: "Adult Protective Services",
    cps: "Child Protective Services",
    ccl: "Community Care Licensing",
    ombudsman: "Long-term care ombudsman",
    other: "Other",
  },
  specialReportState: { to_confirm: "To confirm", confirmed: "Confirmed", not_needed: "Not needed", withdrawn: "Withdrawn" },
  sirKind: {
    death: "Death",
    crime: "Victim of a crime",
    reported: "Abuse or neglect reported to APS or CPS",
    missing: "Missing, police contacted",
    abuse: "Suspected abuse",
    neglect: "Suspected neglect",
    injury: "Serious injury",
    medication: "Medication error",
    hospital: "Unplanned hospital stay",
  },
  sirInjury: {
    cut: "Cut that needed closing",
    puncture: "Puncture, bite or burn treated by a doctor",
    fracture: "Broken bone",
    dislocation: "Dislocation",
    bruise: "Bruise on the head, neck or 2 inches or larger",
    head: "Head injury that needed a doctor",
    peer: "Injury from another individual",
    pressure: "Pressure injury, stage 2 or higher",
  },
  sirPart: {
    kind: "Kind",
    place: "When and where",
    what: "What happened",
    treatment: "Treatment given",
    witnesses: "Witnesses",
    actions: "What was done",
    agencies: "Agencies told",
    family: "Family told",
  },
  clientTab: {
    overview: "Overview",
    profile: "Profile",
    "service-logs": "Service logs",
    notes: "Notes",
    plans: "Plans",
    goals: "Goals",
    authorizations: "Authorizations",
    documents: "Documents",
    "crisis-calls": "Crisis calls",
    incidents: "Incidents",
    team: "Team",
    contacts: "Contacts",
  },
  renewalRequestStatus: { draft: "Draft", sent: "Sent", answered: "Answered" },
  caseRole: { consultant: "Behavior consultant", crisis_backup: "Crisis line backup", bcba: "BCBA" },
  contactRelationship: {
    guardian: "Guardian",
    parent: "Parent",
    conservator: "Conservator",
    family: "Family",
    facility: "Facility",
    school: "School",
    other: "Other",
  },
  contactMethod: { text: "Texts", call: "Calls", email: "Email" },
  staffDocumentKind: {
    offer_letter: "Offer letter",
    id: "ID",
    certificate: "Certificate",
    license: "License",
    background_check: "Background check",
    tax_form: "Tax form",
    other: "Other",
  },
  checklist: { onboarding: "Onboarding", offboarding: "Offboarding" },
  checklistWho: { office: "Office", person: "Staff member" },
  importKind: { clients: "Individuals", contacts: "Individuals' contacts", staff: "Staff", authorizations: "Authorizations", customers: "Private pay customers" },
  documentKind: {
    consent: "Consent",
    authorization: "Authorization",
    assessment: "Assessment",
    referral: "Referral",
    report: "Report",
    other: "Other",
  },
  websiteBlock: {
    hero: "Top of the page",
    facts: "Facts strip",
    audiences: "Who are you",
    services: "Services",
    team: "Team",
    how: "How referrals work",
    area: "Where we work",
    articles: "Newest articles",
    careers: "Careers",
    testimonials: "Testimonials",
  },
  jobSchedule: { full_time: "Full time", part_time: "Part time", per_diem: "Per diem" },
  testimonialRole: {
    family: "Family member",
    caregiver: "Caregiver",
    provider: "Home or program owner",
    staff: "Home or program staff",
    coordinator: "Service Coordinator",
  },
  messageTopic: { services: "Our services", private_pay: "Paying privately", careers: "Working here", general: "Something else" },
  audience: {
    coordinator: "I am a service coordinator",
    family: "I am a parent or family member",
    program: "I run a home, program or school",
  },
  siteImageSlot: {
    logo: "Logo",
    logo_dark: "Logo for dark backgrounds",
    icon: "Icon",
    wordmark: "Wordmark",
    wordmark_dark: "Wordmark for dark backgrounds",
    hero: "Home page photo",
    service_crisis: "Crisis services photo",
    service_fbs: "Behavior services photo",
    service_consulting: "Consulting photo",
    service_training: "Training photo",
    sign_in: "Sign-in photo",
  },
  crisisCallViewEmpty: { open: "Every follow-up is done.", all: "No calls logged yet." },
  referralSource: { form: "Website form", email: "Email", phone: "Phone" },
  referralStatus: { new: "New", contacted: "Contacted", accepted: "Accepted", declined: "Declined", waitlisted: "Waitlisted" },
  referralUrgency: { week: "Within a week", month: "This month", planning: "Planning ahead" },
  referralRisk: {
    self_harm: "Hurt themself",
    harm_others: "Hurt someone else",
    property: "Broke or damaged things",
    elopement: "Ran away or went missing",
    police: "Police were called",
    hospital: "Hospital or psychiatric hold",
  },
  referralRiskShort: {
    self_harm: "Self-harm",
    harm_others: "Hurt others",
    property: "Property damage",
    elopement: "Ran away",
    police: "Police called",
    hospital: "Hospital hold",
  },
  livingSituation: {
    family_home: "With family",
    group_home: "Group home",
    supported_living: "Supported living",
    foster_care: "Foster care",
    own_home: "Own home",
    other: "Somewhere else",
  },
  guardianRole: { parent: "Parent", conservator: "Conservator", legal_guardian: "Legal guardian", other: "Other" },
  referralView: { open: "Open", waitlisted: "Waitlisted", accepted: "Accepted", declined: "Declined", all: "All" },
  referralNextStep: {
    call_back: "Call the coordinator",
    call_family: "Call the family",
    wait_ipp: "Get the IPP",
    wait_papers: "Get the other papers",
    decide: "Decide with the team",
    look_again: "Look again",
  },
  referralContactHow: { phone: "Phone", email: "Email", video: "Video call", in_person: "In person" },
  referralContactWho: { coordinator: "Service Coordinator", guardian: "Family" },
  referralReason: {
    no_hours: "We have no open hours now",
    no_staff_near: "We have no staff near the home",
    no_language: "We have no staff who speak the language",
    wait_papers: "We wait for papers",
    wait_family: "The family is not ready",
    outside_area: "The home is outside our area",
    age: "The age does not fit",
    not_our_service: "They need a service we do not have",
    chose_other: "They chose another provider",
    other: "Another reason",
  },
  billingHold: {
    not_approved: "Visit not approved",
    outside_dates: "Outside the authorization's dates",
    over_units: "Over the authorized units",
    no_rate: "No rate for the day",
    after_entry: "Approved after entry",
  },
  billingState: { draft: "Draft", ready: "Ready", entered: "Entered", paid: "Paid" },
  payUnit: { hour: "hour", session: "session" },
  privateInvoiceStatus: { draft: "Draft", issued: "Awaiting payment", paid: "Paid", void: "Void" },
  privateInvoiceView: { open: "Open", paid: "Paid", void: "Void", all: "All" },
  privateInvoiceViewEmpty: { open: "No drafts and nothing awaiting payment.", paid: "No paid invoices yet.", void: "No void invoices.", all: "No invoices yet." },
  report: {
    hours: "Hours against target",
    verification: "Visit verification",
    referrals: "Referral response times",
    authorizations: "Authorizations ending",
    billing: "Billing by Regional Center",
    crisis: "Crisis calls",
    credentials: "Credentials",
    training: "Training completion",
    deadlines: "Reports due",
    incidents: "Incidents",
    supervision: "Supervision",
  },
  reportShort: {
    hours: "Hours",
    verification: "Verification",
    referrals: "Referrals",
    authorizations: "Authorizations",
    billing: "Billing",
    crisis: "Crisis calls",
    credentials: "Credentials",
    training: "Training",
    deadlines: "Reports due",
    incidents: "Incidents",
    supervision: "Supervision",
  },
  reportEmailEvery: { week: "Every Monday", month: "On the 1st of each month" },
  reportAbout: {
    hours: "Hours delivered by each region and person, against their monthly target.",
    verification: "How many visits passed every check, and which checks fail most.",
    referrals: "How fast referrals got an answer, month by month.",
    authorizations: "Authorizations that end soon, and whether a renewal is on file.",
    billing: "What each Regional Center was billed and has paid.",
    crisis: "Crisis calls in the month, how they ended, and follow-ups still open.",
    credentials: "Required credentials across active staff, and who is missing one.",
    training: "Who has each course, how far they are, and who finished.",
    deadlines: "Clinical reports not yet met, and how many each writer met on time.",
    incidents: "Incidents by kind for the last six months, and every corrective action not done yet.",
    supervision: "Each consultant's supervised minutes and meetings against the monthly target, and the log.",
  },
  holidayCopySkip: {
    taken: "Already on the list",
    past: "Date has passed",
  },
  holidayPolicy: {
    crisis_only: "Crisis only",
    closed: "Closed",
  },
  mileageStart: {
    home: "Home address on file",
    first_visit: "The first visit of the day",
  },
  payrollLayout: {
    detail: "Every day",
    earnings: "Totals by person",
  },
  payrollLayoutNote: {
    detail: "One row a person, day and pay code, with the visits, hours, miles and amounts on it.",
    earnings: "One row a person and earning code for the whole period: hours on each pay code, then mileage and expenses as amounts. Most payroll systems import this shape.",
  },
  mileageStartNote: {
    home: "The trip from home to the first visit is paid.",
    first_visit: "Miles count from the first visit, so the trip from home is not paid.",
  },
  domainKind: {
    app: "Staff app",
    field: "Consultant app",
    portal: "Family and facility portal",
    website: "Website and referral form",
    card: "Visit code page",
  },
  roleCapability: {
    referrals: "Referrals",
    client_details: "Individual details",
    authorizations: "Authorizations",
    schedule: "Schedule visits",
    check_in: "Check in and out",
    individual_notes: "Clinical notes",
    behavior_data: "Behavior data",
    approve_visits: "Approve visits and expenses",
    plans: "Individuals' plans and documents",
    signatures: "E-signatures",
    crisis_log: "Crisis call log",
    billing_worksheets: "Billing worksheets",
    payroll_export: "Payroll export",
    dashboards: "Dashboard",
    staff_records: "Staff records and credentials",
    user_management: "Users and roles",
    audit_log: "Audit log",
    settings: "Settings: rates, service codes, Regional Centers",
    training: "Training courses",
    data_export: "Export all agency data",
    record_retention: "Record retention",
    web_addresses: "Web addresses",
    tasks: "Tasks",
    staff_time: "Time outside visits and time off",
    content: "News and library",
    staff_documents: "Staff documents",
    onboarding: "Onboarding and offboarding",
    staff_directory: "Staff directory",
    report_deadlines: "Report deadlines",
    data_import: "Import existing data",
    company_calendar: "Company calendar",
    goals: "Goals",
    incidents: "Incidents",
    supervision: "Supervision",
    staff_messages: "Team messages",
    diagnoses: "Diagnoses",
    place_assignments: "Center and partner assignments",
  },
  accessLevel: { read: "See", write: "Change", approve: "Approve" },
  accessScope: {
    own: "Own individuals",
    crisis: "On the crisis line",
    own_team: "Own team",
    self: "Self only",
    own_units_left: "Own individuals, units left only",
    non_owner_roles: "Not the Owner role",
    owner_dashboard: "Owner dashboard",
    operations_dashboard: "Operations dashboard",
    supervisor_dashboard: "Supervisor dashboard",
  },
  clientScope: {
    all: "All individuals",
    supervised_and_own: "Their team's individuals and their own",
    crisis_on_call: "Those on the crisis line while on call, otherwise their own",
    assigned: "Individuals assigned to them",
  },
  clientScopeShort: {
    all: "all individuals",
    supervised_and_own: "team and own individuals",
    crisis_on_call: "own, crisis on call",
    assigned: "assigned individuals",
  },
  noteFieldKind: {
    short_text: "Short text",
    long_text: "Long text",
    choice: "One choice",
    multi_choice: "Several choices",
    plan_steps: "Plan's steps",
    number: "Number",
    yes_no: "Yes or no",
    behaviors: "Plan's target behaviors",
  },
  noteLock: {
    no_kind: "This visit's service has no kind set, so it has no note. Ask the office to set the kind under Regional Centers.",
    no_template: "This service has no note template yet. Ask the office to add one under Note templates.",
    not_started: "Check in first. You can write the note once the visit starts.",
    submitted: "You submitted this note. A submitted note never changes.",
    closed: "This visit is cancelled, so it has no note.",
  },
  auditAction: {
    view: "Viewed",
    create: "Added",
    update: "Changed",
    export: "Exported",
    share: "Shared",
    sign: "Signed",
    sign_in: "Signed in",
    sign_in_failed: "Sign-in failed",
    sign_out: "Signed out",
    break_glass: "Break-glass",
  },
  auditEntity: {
    client: "Individual",
    authorization: "Authorization",
    staff: "Staff record",
    credential: "Credential",
    photo: "Photo",
    staff_document: "Staff document",
    checklist: "Checklist",
    import: "Import",
    company_event: "Calendar event",
    calendar_connection: "Calendar connection",
    place_assignment: "Center or partner assignment",
    special_report: "Special incident report",
    individual_note: "Clinical note",
    visit: "Visit",
    plan: "Plan",
    on_call: "On-call roster",
    crisis_call: "Crisis call",
    referral: "Referral",
    invoice: "Billing",
    report: "Report",
    hour_target: "Hour target",
    holiday: "Holiday",
    agency_settings: "Agency rules",
    regional_center: "Regional Center",
    vendor_service: "Vendored service",
    audit_log: "Audit log",
    tenant_data: "All agency data",
    support_access: "Tendline support access",
    card: "Visit code",
    content: "News and library item",
    site_image: "Website image",
    website_team: "Team on the website",
    website_block: "Home page section",
    website_service: "Service on the website",
    website_testimonial: "Testimonial",
    website_message: "Website message",
    job_opening: "Open role",
    agency_domain: "Web address",
    phone_call: "Phone call",
    task: "Task",
    report_deadline: "Report schedule",
    question: "Question to the office",
    goal: "Goal",
    time_kind: "Kind of time",
    time_entry: "Time outside visits",
    incident: "Incident",
    incident_kind: "Incident kind",
    supervision: "Supervision",
    time_off_kind: "Kind of time off",
    time_off: "Time off",
    conversation: "Conversation",
    message: "Message",
    session: "Session",
    note_template: "Note template",
    service_log_template: "Service log template",
    plan_template: "Plan template",
    team_member: "Care team",
    contact: "Contact",
    diagnosis: "Diagnosis",
    document: "Document",
    pay_period: "Pay period",
    customer: "Customer",
    private_invoice: "Private-pay invoice",
    course: "Training course",
    enrollment: "Course assignment",
    facility: "Facility",
    facility_session: "Facility session",
  },
  auditView: {
    all: "All actions",
    view: "Viewed",
    change: "Changed",
    export: "Exported",
    sign_in: "Sign-ins",
    break_glass: "Break-glass",
  },
  signInState: { none: "Not invited", invited: "Invited", ready: "Ready" },
  reportDueState: { not_started: "Not started", in_progress: "Writing", late: "Late", met: "On time", met_late: "Met late" },
  weekday: { 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday", 7: "Sunday" },
  weekdayShort: { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" },
  clientAvailabilityKind: { suits: "Suits", avoid: "Avoid" },
  seriesSkipReason: {
    past: "The date has passed",
    auth_dates: "Outside the authorization's dates",
    auth_units: "No units left on the authorization",
    holiday: "Agency holiday",
    clash: "The person is booked then",
    time_off: "The person is off",
  },
  visitChangeScope: { one: "This visit", later: "This and later visits" },
  seriesEnd: { until: "Ends on a day", count: "Ends after some visits" },
  goalMethod: { count: "Count", rate: "Rate per hour", duration: "Minutes", trials: "Percent of trials correct" },
  goalStatus: { active: "Active", paused: "Paused", met: "Met" },
  goalReached: "Reached",
  goalDirection: { at_least: "At or above", at_most: "At or below" },
  goalChange: { added: "Added", target: "New target", edited: "Edited", paused: "Paused", resumed: "Resumed", met: "Met" },
  goalUnit: { count: "", rate: "/h", duration: " min", trials: "%" },
  goalPeriodRange: (from, to) => `${from} to ${to}`,
  timeKind: { program_planning: "Program planning", report_writing: "Report writing", admin: "Admin", training: "Training", meeting: "Meeting" },
  timeEntryStatus: { submitted: "Waiting", approved: "Approved", sent_back: "Sent back" },
  timeReviewView: { waiting: "Waiting", sent_back: "Sent back", approved: "Approved", all: "All" },
  supervisionKind: { individual: "Individual", group: "Group" },
  supervisionMode: { in_person: "In person", remote: "Remote" },
  supervisionState: { met: "Met", short: "Short", no_hours: "No hours" },
  mySupervisionState: { met: "Met", on_track: "On track", behind: "Behind", short: "Short", no_hours: "No hours" },
  timeOffKind: { vacation: "Vacation", sick: "Sick", personal: "Personal", unpaid: "Unpaid" },
  timeOffStatus: { requested: "Waiting", approved: "Approved", declined: "Declined", withdrawn: "Taken back" },
  timeOffReviewView: { waiting: "Waiting", approved: "Approved", declined: "Declined", all: "All" },
  calendarEventKind: { visit: "Visit", facility_session: "Facility session", supervision: "Supervision", time_off: "Time off", company_event: "Company event" },
  calendarProvider: { google: "Google Calendar", microsoft: "Microsoft 365", test: "Test calendar" },
  calendarState: { connected: "Connected", needs_attention: "Needs attention", removing: "Disconnecting" },
  calendarProblem: {
    access_ended: "The calendar no longer lets Tendline in. Disconnect it, then connect it again.",
    provider_failed: "The calendar service did not answer. Tendline tries again in a few minutes.",
  },
  auditSource: {
    staff: "Staff app",
    field: "Consultant app",
    portal: "Family portal",
    console: "Tendline console",
    system: "System",
  },
  referralViewEmpty: {
    open: "Every referral has an answer.",
    waitlisted: "Nobody is waiting for an opening.",
    accepted: "No referral has been accepted yet.",
    declined: "No referral has been declined.",
    all: "No referral has come in yet.",
  },
};

const es: Terms = {
  staffRole: {
    owner: "Dueño",
    operations: "Operaciones",
    billing: "Facturación",
    bcba: "BCBA",
    consultant: "Consultor",
    crisis: "Línea de crisis",
  },
  clientStatus: { active: "Activo", on_hold: "En pausa", discharged: "Egresado" },
  cardEndReason: { lost: "Perdida", damaged: "Dañada", discharged: "Persona dada de alta", reissued: "Reemplazada" },
  cardReplaceReason: { lost: "Perdida", damaged: "Dañada", reissued: "Otro motivo" },
  service: { crisis: "Crisis", fbs: "FBS", consulting: "Consultoría", training: "Capacitación" },
  serviceLong: {
    crisis: "Manejo de conducta en crisis",
    fbs: "Focus Based Services",
    consulting: "Consultoría de conducta",
    training: "Capacitación",
  },
  unit: { "15min": "15 min", hour: "Hora", day: "Día", visit: "Visita" },
  unitPer: { "15min": "por 15 minutos", hour: "por hora", day: "por día", visit: "por visita" },
  unitRule: {
    "15min": "Una unidad son 15 minutos de visita verificada.",
    hour: "Una unidad es una hora de visita verificada.",
    day: "Una unidad es un día con una visita verificada.",
    visit: "Una unidad es una visita verificada.",
  },
  invoiceMethod: { ebilling: "DDS eBilling", paper: "Factura en papel" },
  grouping: { client_authorization: "Por autorización, por persona", client: "Por persona", service: "Por autorización, por servicio" },
  rounding: { per_visit: "Cada visita, a la unidad", per_month: "Todo el mes, a la unidad" },
  unitsPeriod: { month: "Para cada mes", total: "Para todas las fechas juntas" },
  language: {
    en: "Inglés",
    es: "Español",
    ar: "Árabe",
    hy: "Armenio",
    km: "Jemer (camboyano)",
    yue: "Cantonés",
    cmn: "Mandarín",
    fa: "Farsi",
    hi: "Hindi",
    hmn: "Hmong",
    ja: "Japonés",
    ko: "Coreano",
    lo: "Lao",
    ium: "Mien",
    pa: "Panyabí",
    pt: "Portugués",
    ru: "Ruso",
    tl: "Tagalo",
    th: "Tailandés",
    uk: "Ucraniano",
    vi: "Vietnamita",
    ase: "Lengua de señas americana",
  },
  visitStatus: {
    scheduled: "Programada",
    in_progress: "En curso",
    submitted: "En revisión",
    approved: "Aprobada",
    sent_back: "Devuelta",
    billed: "Facturada",
    locked: "Cerrada",
    cancelled: "Cancelada",
    missed: "Perdida",
  },
  visitStep: { booked: "Programada", checked_in: "Llegada", checked_out: "Salida", typed: "Horas escritas", submitted: "Enviada", approved: "Aprobada", billed: "Facturada" },
  visitStepState: { done: "hecho", next: "sigue", later: "todavía no" },
  visitStepLine: "Pasos de la visita",
  visitStage: { booked: "Programada", late: "Tarde", now: "En curso", log: "Falta el registro", review: "En revisión", sent_back: "Devuelta", approved: "Aprobada", billed: "Facturada", missed: "Perdida", cancelled: "Cancelada" },
  visitPageView: { all: "Todas", booked: "Programadas", now: "En curso", todo: "Falta el registro", review: "En revisión", sent_back: "Devueltas", approved: "Aprobadas", auto: "Aprobadas automáticamente", billed: "Facturadas", missed: "Perdidas", cancelled: "Canceladas" },
  visitPageViewEmpty: {
    all: "Una visita aparece aquí cuando se programa.",
    booked: "No hay visitas por venir.",
    now: "Nadie está ahora en una visita.",
    todo: "Todas las visitas realizadas tienen un registro enviado.",
    review: "Todos los registros enviados ya se revisaron.",
    sent_back: "Ningún registro espera una corrección del consultor.",
    approved: "Una visita aparece aquí cuando se aprueba su registro.",
    auto: "Ningún registro se aprobó automáticamente en los últimos 7 días.",
    billed: "Una visita aparece aquí cuando está en una factura.",
    missed: "Ninguna visita se marcó como perdida.",
    cancelled: "Ninguna visita se canceló.",
  },
  visitView: { all: "Todas", attention: "Requieren atención", upcoming: "Próximas", done: "Terminadas", cancelled: "Canceladas" },
  visitPinState: { verified: "Verificada", in_progress: "En curso", review: "Por revisar", other: "Sin verificar" },
  contentKind: { announcement: "Anuncio", article: "Biblioteca" },
  contentAudience: { owner: "Dueños", operations: "Operaciones", billing: "Facturación", bcba: "BCBA", consultant: "Consultores", crisis: "Línea de crisis", family: "Familias", facility: "Personal de centros", public: "Sitio web público" },
  contentStatus: { draft: "Borrador", scheduled: "Programado", live: "Publicado", ended: "Terminado", archived: "Retirado" },
  contentView: { all: "Todo", announcement: "Anuncios", article: "Biblioteca", draft: "Borradores" },
  contentBlock: { heading: "Título", text: "Texto", list: "Lista", link: "Enlace", image: "Imagen", file: "Archivo" },
  contentConfirmView: { not_yet: "Sin confirmar", confirmed: "Confirmado", all: "Todos" },
  visitLocation: { home: "Hogar", community: "Comunidad", facility: "Centro" },
  serviceLogPlace: { home: "Casa", facility: "Centro", on_site: "En el sitio", community_outing: "Salida a la comunidad", telephone: "Teléfono", telehealth: "Telesalud", office: "Oficina", other: "Otro" },
  facilityType: { group_home: "Hogar grupal", day_program: "Programa de día", supported_living: "Vida con apoyo", other: "Otro" },
  facilitySessionStatus: { scheduled: "Reservada", in_progress: "En curso", done: "Terminada", cancelled: "Cancelada" },
  sessionOutcome: { held: "Se realizó", not_held: "No se realizó", moved: "Pasó a otro día" },
  partnerPayer: { nobody: "Nadie todavía", self: "Este socio", other: "Otro cliente" },
  notification: {
    authorization_ending: () => "La autorización termina en menos de 30 días",
    authorization_units_low: () => "A la autorización le quedan pocas unidades",
    credential_expiring: (days) => (days ? `La credencial vence en ${days} días` : "La credencial vence pronto"),
    referral_due_soon: () => "El referido necesita respuesta en menos de 4 horas",
    referral_overdue: () => "El referido pasó su hora de respuesta",
    referral_next_step: () => "Hoy toca el siguiente paso de un referido",
    visit_sent_back: () => "Le devolvieron una visita",
    card_inactive_scan: () => "Se escaneó un código de visita desactivado al registrar la llegada",
    card_far_scans: () => "Un código de visita se escaneó lejos del hogar de la persona 3 veces en 30 días",
    card_reprint_needed: () => "Se registró una llegada a mano sin el código de visita. Imprima el código de nuevo",
    records_due: () => "Los registros de una persona dada de alta pasaron su fecha de conservación",
    content_reminder: () => "Un aviso de Noticias y biblioteca necesita su confirmación",
    content_published: () => "Nuevo en Noticias y biblioteca",
    task_assigned: () => "Le asignaron una tarea",
    task_overdue: () => "Una tarea de alguien a quien supervisa está vencida",
    task_moved: () => "Una tarea que usted dio tiene un nuevo día",
    report_due: (days) => (days === null ? "Un informe vence pronto" : days === 0 ? "Un informe vence hoy" : days === 1 ? "Un informe vence mañana" : `Un informe vence en ${days} días`),
    report_late: () => "Un informe pasó su fecha de entrega",
    question_asked: () => "Llegó una pregunta para la oficina",
    question_answered: () => "La oficina respondió su pregunta",
    time_sent_back: () => "Le devolvieron tiempo que registró",
    incident_reported: () => "Se reportó un incidente",
    incident_reviewed: () => "Se revisó su reporte de incidente",
    time_off_approved: () => "Aprobaron su tiempo libre",
    time_off_declined: () => "Rechazaron su tiempo libre",
    message_received: () => "Tiene un mensaje nuevo",
    course_given: () => "Tiene un curso nuevo",
  },
  notificationAbout: {
    authorization_ending: "Autorización",
    authorization_units_low: "Autorización",
    credential_expiring: "Credencial",
    referral_due_soon: "Referido",
    referral_overdue: "Referido",
    referral_next_step: "Referido",
    visit_sent_back: "Visita",
    card_inactive_scan: "Código de visita",
    card_far_scans: "Código de visita",
    card_reprint_needed: "Código de visita",
    records_due: "Registros",
    content_reminder: "Noticias",
    content_published: "Noticias",
    task_assigned: "Tarea",
    task_overdue: "Tarea",
    task_moved: "Tarea",
    report_due: "Informe",
    report_late: "Informe",
    question_asked: "Pregunta",
    question_answered: "Pregunta",
    time_sent_back: "Otro trabajo",
    incident_reported: "Incidente",
    incident_reviewed: "Incidente",
    time_off_approved: "Tiempo libre",
    time_off_declined: "Tiempo libre",
    message_received: "Mensaje",
    course_given: "Curso",
  },
  visitFlag: {
    CARD_MISMATCH: "El código de visita es de otra persona",
    CARD_INACTIVE: "El código de visita ya no está activo",
    OUTSIDE_RADIUS: "Registro lejos de la dirección",
    LOW_GPS_ACCURACY: "Ubicación poco precisa",
    OUTSIDE_AUTH_DATES: "Fuera de las fechas de la autorización",
    UNITS_EXCEEDED: "Supera las unidades autorizadas",
    OFF_SCHEDULE: "Lejos de la hora programada",
    DURATION_UNUSUAL: "Duración fuera de lo normal",
    MANUAL_CHECKIN: "Código no escaneado: registro manual",
    CLOCK_SKEW: "El reloj del teléfono estaba mal",
    MILEAGE_EDITED: "Millas cambiadas a mano",
    NO_LOCATION: "No se registró la ubicación",
    NO_ADDRESS_POINT: "La dirección no está en el mapa",
    TIMES_TYPED: "Horas escritas a mano: nadie registró la llegada",
  },
  visitFlagShort: {
    CARD_MISMATCH: "Otro código",
    CARD_INACTIVE: "Código inactivo",
    OUTSIDE_RADIUS: "Otra ubicación",
    LOW_GPS_ACCURACY: "Ubicación imprecisa",
    OUTSIDE_AUTH_DATES: "Sin cobertura",
    UNITS_EXCEEDED: "Unidades excedidas",
    OFF_SCHEDULE: "Otra hora",
    DURATION_UNUSUAL: "Duración inusual",
    MANUAL_CHECKIN: "Registro manual",
    CLOCK_SKEW: "Reloj incorrecto",
    MILEAGE_EDITED: "Millas editadas",
    NO_LOCATION: "Sin ubicación",
    NO_ADDRESS_POINT: "Sin mapa",
    TIMES_TYPED: "Manual",
  },
  visitCheck: { card: "Código de visita", location: "Ubicación", time: "Hora", authorization: "Autorización" },
  checkInMethod: { qr: "Código escaneado", manual: "Manual", nfc: "Tarjeta acercada", site: "En el centro", typed: "Horas escritas" },
  expenseCategory: { parking: "Estacionamiento", tolls: "Peajes", supplies: "Materiales", meal: "Comida", other: "Otro" },
  manualReason: {
    card_missing: "La carpeta no está aquí",
    code_unreadable: "El código no se puede escanear",
    camera_broken: "Mi cámara no funciona",
    other: "Otra razón",
  },
  missedReason: {
    not_home: "La persona no estaba en casa",
    late_cancel: "Cancelada muy tarde",
    client_ill: "La persona estaba enferma",
    staff_unable: "El personal no pudo ir",
    other: "Otra razón",
  },
  visitCheckAsks: {
    card: "¿Se escaneó el código de visita de la persona en la visita?",
    location: "¿Estaba el teléfono cerca de la dirección registrada?",
    time: "¿Empezó la visita cerca de su hora y duró lo normal?",
    authorization: "¿Está el día dentro de la autorización, con unidades disponibles?",
  },
  visitViewEmpty: {
    all: "No hay nada programado para este día.",
    attention: "Todas las visitas hasta ahora se registraron y pasaron sus controles.",
    upcoming: "Todas las visitas programadas para este día ya empezaron.",
    done: "Todavía no se ha terminado ni enviado ninguna visita para revisión.",
    cancelled: "No se canceló ninguna visita este día.",
  },
  approvalView: { review: "Por revisar", todo: "Sin enviar", sent_back: "Devueltas", approved: "Aprobadas", auto: "Aprobadas automáticamente", all: "Todos los registros" },
  approvalViewEmpty: {
    review: "Todas las visitas enviadas ya se revisaron.",
    todo: "Todas las visitas realizadas tienen un registro enviado.",
    sent_back: "Ninguna visita espera una corrección del consultor.",
    approved: "Un registro aparece aquí cuando se aprueba.",
    auto: "Ninguna visita se aprobó automáticamente en los últimos 7 días.",
    all: "Una visita aparece aquí cuando su consultor registra la salida.",
  },
  approvalDecision: { approved: "Aprobada", auto_approved: "Aprobada automáticamente", sent_back: "Devuelta", reopened: "Reabierta para revisión" },
  approvalReasonHeading: { review: "Por qué necesita revisión", todo: "Estado", sent_back: "Qué hay que corregir", approved: "Estado", auto: "Controles", all: "Estado" },
  planType: { crisis: "Plan de crisis", deescalation: "Guía de desescalada", fbs: "Plan FBS", assessment: "Evaluación", progress_report: "Informe de progreso" },
  planTypePlural: { crisis: "Planes de crisis", deescalation: "Guías de desescalada", fbs: "Planes FBS", assessment: "Evaluaciones", progress_report: "Informes de progreso" },
  planStatus: { draft: "Borrador", signing: "En firma", final: "Final", superseded: "Reemplazado" },
  planView: { action: "Requieren acción", due: "Revisión pendiente", drafts: "Borradores", all: "Todos los planes" },
  planViewEmpty: {
    action: "Ningún plan se está redactando ni espera firmas.",
    due: "Ningún plan final llega a su fecha de revisión en los próximos 30 días.",
    drafts: "Ningún plan se está redactando.",
    all: "Todavía no hay planes. Empiece uno desde una plantilla con Nuevo plan.",
  },
  signerRole: { bcba: "BCBA", supervisor: "Supervisor clínico", guardian: "Tutor", facility: "Centro", consultant: "Consultor", other: "Otro" },
  signMethod: { in_app: "Firmado en la aplicación", paper: "Firmado en papel", portal: "Firmado en el portal" },
  crisisOutcome: {
    calmed: "Se calmó por teléfono",
    coached: "Se orientó al personal o la familia",
    returned: "La persona volvió o fue encontrada",
    emergency: "Se llamó al 911",
    other: "Otro",
  },
  crisisConcern: {
    elopement: "Fuga",
    harm_others: "Agresión a otros",
    self_harm: "Autolesión",
    property: "Daño a la propiedad",
    other: "Otra cosa",
  },
  followUpKind: { none: "Ninguno", visit: "Visita", task: "Tarea" },
  crisisCallView: { open: "Seguimientos abiertos", all: "Todas las llamadas" },
  taskRepeat: { none: "No se repite", daily: "Cada día", weekly: "Cada semana", monthly: "Cada mes" },
  taskState: { overdue: "Vencida", due_soon: "Vence pronto", open: "Abierta", done: "Hecha" },
  questionView: { mine: "Mis preguntas", open: "En espera", answered: "Respondidas", all: "Todas" },
  questionViewEmpty: {
    mine: "Aún no le ha preguntado nada a la oficina.",
    open: "Todas las preguntas tienen respuesta.",
    answered: "Ninguna pregunta tiene respuesta todavía.",
    all: "Nadie le ha preguntado nada a la oficina todavía.",
  },
  incidentKind: {
    injury: "Lesión",
    restraint: "Restricción física",
    police: "Llamada a la policía",
    hospital: "Hospital o emergencias",
    property_damage: "Daño a la propiedad",
    medication: "Medicamento",
    complaint: "Queja",
    other: "Otro",
  },
  incidentView: { waiting: "En espera", reviewed: "Revisados", all: "Todos", mine: "Reportados por mí" },
  incidentViewEmpty: {
    waiting: "Ningún incidente espera revisión.",
    reviewed: "Ningún incidente está revisado todavía.",
    all: "No hay incidentes que mostrar.",
    mine: "Usted no ha reportado ningún incidente.",
  },
  sirAnswer: {
    police: "Se llamó a la policía",
    hospital: "Fue a un hospital o sala de emergencias",
    treated: "Un médico o enfermero lo atendió",
    medication: "Medicina olvidada o equivocada",
    missing: "La persona estuvo desaparecida",
    abuse: "Posible abuso o negligencia",
  },
  sirHow: { phone: "Teléfono", fax: "Fax", online: "Formulario en línea", other: "Otra forma" },
  sirAgency: {
    police: "Policía",
    aps: "Servicios de Protección para Adultos",
    cps: "Servicios de Protección Infantil",
    ccl: "Licencias de Cuidado Comunitario",
    ombudsman: "Defensor de cuidado a largo plazo",
    other: "Otra",
  },
  specialReportState: { to_confirm: "Por confirmar", confirmed: "Confirmado", not_needed: "No hace falta", withdrawn: "Retirado" },
  sirKind: {
    death: "Muerte",
    crime: "Víctima de un delito",
    reported: "Abuso o negligencia reportado a APS o CPS",
    missing: "Desaparecida, se avisó a la policía",
    abuse: "Sospecha de abuso",
    neglect: "Sospecha de negligencia",
    injury: "Lesión grave",
    medication: "Error de medicamento",
    hospital: "Hospitalización no planeada",
  },
  sirInjury: {
    cut: "Corte que necesitó cerrarse",
    puncture: "Punción, mordida o quemadura tratada por un médico",
    fracture: "Hueso roto",
    dislocation: "Dislocación",
    bruise: "Moretón en la cabeza, el cuello o de 2 pulgadas o más",
    head: "Lesión en la cabeza que necesitó un médico",
    peer: "Lesión causada por otra persona atendida",
    pressure: "Úlcera por presión, etapa 2 o más",
  },
  sirPart: {
    kind: "Tipo",
    place: "Cuándo y dónde",
    what: "Qué pasó",
    treatment: "Tratamiento",
    witnesses: "Testigos",
    actions: "Qué se hizo",
    agencies: "Agencias avisadas",
    family: "Familia avisada",
  },
  clientTab: {
    overview: "Resumen",
    profile: "Perfil",
    "service-logs": "Registros de servicio",
    notes: "Notas",
    plans: "Planes",
    goals: "Metas",
    authorizations: "Autorizaciones",
    documents: "Documentos",
    "crisis-calls": "Llamadas de crisis",
    incidents: "Incidentes",
    team: "Equipo",
    contacts: "Contactos",
  },
  renewalRequestStatus: { draft: "Borrador", sent: "Enviada", answered: "Respondida" },
  caseRole: { consultant: "Consultor de conducta", crisis_backup: "Respaldo de la línea de crisis", bcba: "BCBA" },
  contactRelationship: {
    guardian: "Tutor legal",
    parent: "Padre o madre",
    conservator: "Curador",
    family: "Familia",
    facility: "Centro",
    school: "Escuela",
    other: "Otro",
  },
  contactMethod: { text: "Mensajes de texto", call: "Llamadas", email: "Correo electrónico" },
  staffDocumentKind: {
    offer_letter: "Carta de oferta",
    id: "Identificación",
    certificate: "Certificado",
    license: "Licencia",
    background_check: "Verificación de antecedentes",
    tax_form: "Formulario de impuestos",
    other: "Otro",
  },
  checklist: { onboarding: "Incorporación", offboarding: "Salida" },
  checklistWho: { office: "Oficina", person: "Miembro del personal" },
  importKind: { clients: "Personas", contacts: "Contactos de las personas", staff: "Personal", authorizations: "Autorizaciones", customers: "Clientes de pago privado" },
  documentKind: {
    consent: "Consentimiento",
    authorization: "Autorización",
    assessment: "Evaluación",
    referral: "Remisión",
    report: "Informe",
    other: "Otro",
  },
  websiteBlock: {
    hero: "Parte de arriba de la página",
    facts: "Franja de datos",
    audiences: "Quién es usted",
    services: "Servicios",
    team: "Equipo",
    how: "Cómo funcionan los referidos",
    area: "Dónde trabajamos",
    articles: "Artículos más recientes",
    careers: "Empleo",
    testimonials: "Testimonios",
  },
  jobSchedule: { full_time: "Tiempo completo", part_time: "Medio tiempo", per_diem: "Por día" },
  testimonialRole: {
    family: "Familiar",
    caregiver: "Cuidador",
    provider: "Dueño de residencia o programa",
    staff: "Personal de residencia o programa",
    coordinator: "Coordinador de servicios",
  },
  messageTopic: { services: "Nuestros servicios", private_pay: "Pago privado", careers: "Trabajar aquí", general: "Otra cosa" },
  audience: {
    coordinator: "Soy coordinador de servicios",
    family: "Soy padre, madre o familiar",
    program: "Dirijo un hogar, programa o escuela",
  },
  siteImageSlot: {
    logo: "Logotipo",
    logo_dark: "Logotipo para fondos oscuros",
    icon: "Ícono",
    wordmark: "Nombre en letras",
    wordmark_dark: "Nombre en letras para fondos oscuros",
    hero: "Foto de la página de inicio",
    service_crisis: "Foto de servicios de crisis",
    service_fbs: "Foto de servicios de conducta",
    service_consulting: "Foto de consultoría",
    service_training: "Foto de capacitación",
    sign_in: "Foto de la página para entrar",
  },
  crisisCallViewEmpty: { open: "Todos los seguimientos están hechos.", all: "Aún no hay llamadas registradas." },
  referralSource: { form: "Formulario web", email: "Correo", phone: "Teléfono" },
  referralStatus: { new: "Nuevo", contacted: "Contactado", accepted: "Aceptado", declined: "Rechazado", waitlisted: "En espera" },
  referralUrgency: { week: "En una semana", month: "Este mes", planning: "Con tiempo" },
  referralRisk: {
    self_harm: "Se lastimó",
    harm_others: "Lastimó a otra persona",
    property: "Rompió o dañó cosas",
    elopement: "Se escapó o desapareció",
    police: "Se llamó a la policía",
    hospital: "Hospital o retención psiquiátrica",
  },
  referralRiskShort: {
    self_harm: "Autolesión",
    harm_others: "Agresión",
    property: "Daños materiales",
    elopement: "Se escapó",
    police: "Policía llamada",
    hospital: "Retención hospitalaria",
  },
  livingSituation: {
    family_home: "Con su familia",
    group_home: "Hogar grupal",
    supported_living: "Vida con apoyo",
    foster_care: "Hogar de crianza",
    own_home: "Su propia casa",
    other: "Otro lugar",
  },
  guardianRole: { parent: "Padre o madre", conservator: "Curador", legal_guardian: "Tutor legal", other: "Otro" },
  referralView: { open: "Abiertos", waitlisted: "En lista de espera", accepted: "Aceptados", declined: "Rechazados", all: "Todos" },
  referralNextStep: {
    call_back: "Llamar al coordinador",
    call_family: "Llamar a la familia",
    wait_ipp: "Conseguir el IPP",
    wait_papers: "Conseguir los otros documentos",
    decide: "Decidir con el equipo",
    look_again: "Revisar otra vez",
  },
  referralContactHow: { phone: "Teléfono", email: "Correo", video: "Videollamada", in_person: "En persona" },
  referralContactWho: { coordinator: "Coordinador de servicios", guardian: "Familia" },
  referralReason: {
    no_hours: "No tenemos horas libres ahora",
    no_staff_near: "No tenemos personal cerca de la casa",
    no_language: "No tenemos personal que hable el idioma",
    wait_papers: "Esperamos documentos",
    wait_family: "La familia aún no está lista",
    outside_area: "La casa está fuera de nuestra zona",
    age: "La edad no corresponde",
    not_our_service: "Necesita un servicio que no damos",
    chose_other: "Eligieron otro proveedor",
    other: "Otro motivo",
  },
  billingHold: {
    not_approved: "Visita sin aprobar",
    outside_dates: "Fuera de las fechas de la autorización",
    over_units: "Más de las unidades autorizadas",
    no_rate: "Sin tarifa para el día",
    after_entry: "Aprobada después de registrar",
  },
  billingState: { draft: "Borrador", ready: "Lista", entered: "Registrada", paid: "Pagada" },
  payUnit: { hour: "hora", session: "sesión" },
  privateInvoiceStatus: { draft: "Borrador", issued: "En espera de pago", paid: "Pagada", void: "Anulada" },
  privateInvoiceView: { open: "Abiertas", paid: "Pagadas", void: "Anuladas", all: "Todas" },
  privateInvoiceViewEmpty: { open: "No hay borradores ni facturas en espera de pago.", paid: "Todavía no hay facturas pagadas.", void: "No hay facturas anuladas.", all: "Todavía no hay facturas." },
  report: {
    hours: "Horas frente a la meta",
    verification: "Verificación de visitas",
    referrals: "Tiempos de respuesta a referidos",
    authorizations: "Autorizaciones por vencer",
    billing: "Facturación por Centro Regional",
    crisis: "Llamadas de crisis",
    credentials: "Credenciales",
    training: "Capacitación terminada",
    deadlines: "Informes pendientes",
    incidents: "Incidentes",
    supervision: "Supervisión",
  },
  reportShort: {
    hours: "Horas",
    verification: "Verificación",
    referrals: "Referidos",
    authorizations: "Autorizaciones",
    billing: "Facturación",
    crisis: "Crisis",
    credentials: "Credenciales",
    training: "Capacitación",
    deadlines: "Vencimientos",
    incidents: "Incidentes",
    supervision: "Supervisión",
  },
  reportEmailEvery: { week: "Cada lunes", month: "El día 1 de cada mes" },
  reportAbout: {
    hours: "Horas dadas por cada región y persona, frente a su meta mensual.",
    verification: "Cuántas visitas pasaron todas las revisiones, y cuáles fallan más.",
    referrals: "Qué tan rápido se respondió a los referidos, mes a mes.",
    authorizations: "Autorizaciones que vencen pronto, y si ya hay una renovación.",
    billing: "Lo facturado a cada Centro Regional y lo que ha pagado.",
    crisis: "Llamadas de crisis del mes, cómo terminaron y los seguimientos pendientes.",
    credentials: "Credenciales requeridas del personal activo, y a quién le falta una.",
    training: "Quién tiene cada curso, cuánto avanzó y quién lo terminó.",
    deadlines: "Informes clínicos aún pendientes, y cuántos entregó a tiempo cada autor.",
    incidents: "Incidentes por tipo en los últimos seis meses, y cada acción correctiva sin hacer.",
    supervision: "Los minutos supervisados y las reuniones de cada consultor frente a la meta del mes, y el registro.",
  },
  holidayCopySkip: {
    taken: "Ya está en la lista",
    past: "La fecha ya pasó",
  },
  holidayPolicy: {
    crisis_only: "Solo crisis",
    closed: "Cerrado",
  },
  mileageStart: {
    home: "Domicilio registrado",
    first_visit: "La primera visita del día",
  },
  payrollLayout: {
    detail: "Cada día",
    earnings: "Totales por persona",
  },
  payrollLayoutNote: {
    detail: "Una fila por persona, día y código de pago, con las visitas, horas, millas y montos.",
    earnings: "Una fila por persona y código de ingreso para todo el período: horas en cada código de pago, y luego millaje y gastos como montos. La mayoría de los sistemas de nómina importan esta forma.",
  },
  mileageStartNote: {
    home: "Se paga el viaje de la casa a la primera visita.",
    first_visit: "Las millas cuentan desde la primera visita, así que el viaje desde la casa no se paga.",
  },
  domainKind: {
    app: "App del personal",
    field: "App de consultores",
    portal: "Portal para familias e instalaciones",
    website: "Sitio web y formulario de referidos",
    card: "Página del código de visita",
  },
  roleCapability: {
    referrals: "Referidos",
    client_details: "Datos de la persona",
    authorizations: "Autorizaciones",
    schedule: "Programar visitas",
    check_in: "Registrar entrada y salida",
    individual_notes: "Notas clínicas",
    behavior_data: "Datos de conducta",
    approve_visits: "Aprobar visitas y gastos",
    plans: "Planes y documentos de la persona",
    signatures: "Firmas electrónicas",
    crisis_log: "Registro de llamadas de crisis",
    billing_worksheets: "Hojas de facturación",
    payroll_export: "Exportación de nómina",
    dashboards: "Panel",
    staff_records: "Expedientes y credenciales del personal",
    user_management: "Usuarios y roles",
    audit_log: "Registro de auditoría",
    settings: "Configuración: tarifas, códigos de servicio, Centros Regionales",
    training: "Cursos de capacitación",
    data_export: "Exportar todos los datos de la agencia",
    record_retention: "Conservación de registros",
    web_addresses: "Direcciones web",
    tasks: "Tareas",
    staff_time: "Tiempo fuera de visitas y tiempo libre",
    content: "Noticias y biblioteca",
    staff_documents: "Documentos del personal",
    onboarding: "Incorporación y salida",
    staff_directory: "Directorio del personal",
    report_deadlines: "Plazos de informes",
    data_import: "Importar datos existentes",
    company_calendar: "Calendario de la empresa",
    goals: "Metas",
    incidents: "Incidentes",
    supervision: "Supervisión",
    staff_messages: "Mensajes del equipo",
    diagnoses: "Diagnósticos",
    place_assignments: "Asignación a centros y socios",
  },
  accessLevel: { read: "Ver", write: "Cambiar", approve: "Aprobar" },
  accessScope: {
    own: "Las que atiende",
    crisis: "En la línea de crisis",
    own_team: "Su equipo",
    self: "Solo lo suyo",
    own_units_left: "Las que atiende, solo unidades restantes",
    non_owner_roles: "Excepto el rol de Dueño",
    owner_dashboard: "Panel del propietario",
    operations_dashboard: "Panel de operaciones",
    supervisor_dashboard: "Panel del supervisor",
  },
  clientScope: {
    all: "Todas las personas",
    supervised_and_own: "Las personas de su equipo y las suyas",
    crisis_on_call: "Las de la línea de crisis durante la guardia; si no, las suyas",
    assigned: "Las que tiene asignadas",
  },
  clientScopeShort: {
    all: "todas las personas",
    supervised_and_own: "su equipo y las suyas",
    crisis_on_call: "las suyas, crisis en guardia",
    assigned: "personas asignadas",
  },
  noteFieldKind: {
    short_text: "Texto corto",
    long_text: "Texto largo",
    choice: "Una opción",
    multi_choice: "Varias opciones",
    plan_steps: "Pasos del plan",
    number: "Número",
    yes_no: "Sí o no",
    behaviors: "Conductas meta del plan",
  },
  noteLock: {
    no_kind: "El servicio de esta visita no tiene tipo, así que no tiene nota. Pida a la oficina que lo indique en Centros regionales.",
    no_template: "Este servicio aún no tiene plantilla de nota. Pida a la oficina que agregue una en Plantillas de notas.",
    not_started: "Primero registre la llegada. Puede escribir la nota cuando empiece la visita.",
    submitted: "Usted envió esta nota. Una nota enviada no cambia nunca.",
    closed: "Esta visita se canceló, así que no tiene nota.",
  },
  auditAction: {
    view: "Vio",
    create: "Agregó",
    update: "Cambió",
    export: "Exportó",
    share: "Compartió",
    sign: "Firmó",
    sign_in: "Inició sesión",
    sign_in_failed: "Inicio de sesión fallido",
    sign_out: "Cerró sesión",
    break_glass: "Acceso de emergencia",
  },
  auditEntity: {
    client: "Persona",
    authorization: "Autorización",
    staff: "Expediente de personal",
    credential: "Credencial",
    photo: "Foto",
    staff_document: "Documento del personal",
    checklist: "Lista de pasos",
    import: "Importación",
    company_event: "Evento del calendario",
    calendar_connection: "Conexión de calendario",
    place_assignment: "Asignación a un centro o socio",
    special_report: "Informe de incidente especial",
    individual_note: "Nota clínica",
    visit: "Visita",
    plan: "Plan",
    on_call: "Turnos de guardia",
    crisis_call: "Llamada de crisis",
    referral: "Referido",
    invoice: "Facturación",
    report: "Informe",
    hour_target: "Meta de horas",
    holiday: "Día festivo",
    agency_settings: "Reglas de la agencia",
    regional_center: "Centro Regional",
    vendor_service: "Servicio contratado",
    audit_log: "Registro de auditoría",
    tenant_data: "Todos los datos de la agencia",
    support_access: "Acceso del soporte de Tendline",
    card: "Código de visita",
    content: "Aviso de noticias y biblioteca",
    site_image: "Imagen del sitio web",
    website_team: "Equipo en el sitio web",
    website_block: "Sección de la página principal",
    website_service: "Servicio en el sitio web",
    website_testimonial: "Testimonio",
    website_message: "Mensaje del sitio web",
    job_opening: "Puesto abierto",
    agency_domain: "Dirección web",
    phone_call: "Llamada telefónica",
    task: "Tarea",
    report_deadline: "Calendario de informes",
    question: "Pregunta a la oficina",
    goal: "Meta",
    time_kind: "Tipo de tiempo",
    time_entry: "Tiempo fuera de visitas",
    incident: "Incidente",
    incident_kind: "Tipo de incidente",
    supervision: "Supervisión",
    time_off_kind: "Tipo de tiempo libre",
    time_off: "Tiempo libre",
    conversation: "Conversación",
    message: "Mensaje",
    session: "Sesión",
    note_template: "Plantilla de nota",
    service_log_template: "Plantilla de registro de servicio",
    plan_template: "Plantilla de plan",
    team_member: "Equipo de atención",
    contact: "Contacto",
    diagnosis: "Diagnóstico",
    document: "Documento",
    pay_period: "Período de pago",
    customer: "Cliente de pago privado",
    private_invoice: "Factura de pago privado",
    course: "Curso de capacitación",
    enrollment: "Asignación de curso",
    facility: "Centro",
    facility_session: "Sesión en un centro",
  },
  auditView: {
    all: "Todas las acciones",
    view: "Vistas",
    change: "Cambios",
    export: "Exportaciones",
    sign_in: "Inicios de sesión",
    break_glass: "Acceso de emergencia",
  },
  signInState: { none: "Sin invitar", invited: "Invitado", ready: "Lista" },
  reportDueState: { not_started: "Sin empezar", in_progress: "En redacción", late: "Atrasado", met: "A tiempo", met_late: "Tarde" },
  weekday: { 1: "Lunes", 2: "Martes", 3: "Miércoles", 4: "Jueves", 5: "Viernes", 6: "Sábado", 7: "Domingo" },
  weekdayShort: { 1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb", 7: "Dom" },
  clientAvailabilityKind: { suits: "Le conviene", avoid: "Evitar" },
  seriesSkipReason: {
    past: "La fecha ya pasó",
    auth_dates: "Fuera de las fechas de la autorización",
    auth_units: "La autorización no tiene unidades",
    holiday: "Día festivo de la agencia",
    clash: "La persona ya tiene algo",
    time_off: "La persona tiene tiempo libre",
  },
  visitChangeScope: { one: "Esta visita", later: "Esta y las siguientes" },
  seriesEnd: { until: "Termina en una fecha", count: "Termina después de unas visitas" },
  goalMethod: { count: "Conteo", rate: "Tasa por hora", duration: "Minutos", trials: "Porcentaje de intentos correctos" },
  goalStatus: { active: "Activa", paused: "En pausa", met: "Cumplida" },
  goalReached: "Alcanzada",
  goalDirection: { at_least: "En o sobre", at_most: "En o bajo" },
  goalChange: { added: "Agregada", target: "Nueva meta", edited: "Editada", paused: "En pausa", resumed: "Reanudada", met: "Cumplida" },
  goalUnit: { count: "", rate: "/h", duration: " min", trials: "%" },
  goalPeriodRange: (from, to) => `${from} a ${to}`,
  timeKind: { program_planning: "Planificación del programa", report_writing: "Redacción de informes", admin: "Administración", training: "Capacitación", meeting: "Reunión" },
  timeEntryStatus: { submitted: "En espera", approved: "Aprobado", sent_back: "Devuelto" },
  timeReviewView: { waiting: "En espera", sent_back: "Devueltos", approved: "Aprobados", all: "Todos" },
  supervisionKind: { individual: "Individual", group: "Grupal" },
  supervisionMode: { in_person: "En persona", remote: "A distancia" },
  supervisionState: { met: "Cumplida", short: "Faltan", no_hours: "Sin horas" },
  mySupervisionState: { met: "Cumplida", on_track: "Al día", behind: "Atrasada", short: "Faltan", no_hours: "Sin horas" },
  timeOffKind: { vacation: "Vacaciones", sick: "Enfermedad", personal: "Personal", unpaid: "Sin goce de sueldo" },
  timeOffStatus: { requested: "En espera", approved: "Aprobado", declined: "Rechazado", withdrawn: "Retirado" },
  timeOffReviewView: { waiting: "En espera", approved: "Aprobados", declined: "Rechazados", all: "Todos" },
  calendarEventKind: { visit: "Visita", facility_session: "Sesión en un centro", supervision: "Supervisión", time_off: "Tiempo libre", company_event: "Evento de la empresa" },
  calendarProvider: { google: "Google Calendar", microsoft: "Microsoft 365", test: "Calendario de prueba" },
  calendarState: { connected: "Conectado", needs_attention: "Requiere atención", removing: "Desconectando" },
  calendarProblem: {
    access_ended: "El calendario ya no deja entrar a Tendline. Desconéctelo y vuelva a conectarlo.",
    provider_failed: "El servicio de calendario no respondió. Tendline lo intenta de nuevo en unos minutos.",
  },
  auditSource: {
    staff: "App del personal",
    field: "App de consultores",
    portal: "Portal familiar",
    console: "Consola de Tendline",
    system: "Sistema",
  },
  referralViewEmpty: {
    open: "Todos los referidos tienen respuesta.",
    waitlisted: "Nadie espera un lugar.",
    accepted: "Aún no se ha aceptado ningún referido.",
    declined: "No se ha rechazado ningún referido.",
    all: "Todavía no ha llegado ningún referido.",
  },
};

const all: Record<Lang, Terms> = { en, es };

/** The words for every fixed list, in `lang`. */
export function terms(lang: Lang): Terms {
  return all[lang];
}
