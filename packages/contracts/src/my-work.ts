// The consultant app's own lists (NAV-15, D-91): the schedule, service logs,
// and mileage and expenses of the signed-in person, and what the sidebar says.
import type { ApprovalEntry, ContentView, ExpenseCategory, FacilitySession, LocalTime, PrivatePayService, ServiceLogPerson, VisitSummary } from "./index.ts";

/** GET /api/v1/me/status: what the consultant app's sidebar shows beside the counts of /me/nav-counts. */
export interface MyStatus {
  /** The visit or session checked into and not out of, and the minutes so far. */
  underWay: { kind: "visit" | "session"; minutes: number } | null;
  /** Service logs the person still owes (D-128): checked out and not submitted, or sent back. */
  serviceLogs: number;
}

/** The ways to look at the schedule. */
export const SCHEDULE_VIEWS = ["week", "month", "list"] as const;
export type ScheduleView = (typeof SCHEDULE_VIEWS)[number];

/** The tabs of My tasks in the consultant app: still to do, done, the ones the person gave someone else, and (D-139) all of those, open and done. */
export const MY_TASK_TABS = ["mine", "todo", "done", "made"] as const;
export type MyTaskTab = (typeof MY_TASK_TABS)[number];
/** D-137: the office's Show menu: the same, and Everyone's tasks for Owner and Operations. */
export const TASK_TABS = ["all", ...MY_TASK_TABS] as const;
export type TaskTab = (typeof TASK_TABS)[number];

/** D-131: the Status filter of the person's own notes (VISIT-24): both, the drafts to finish, or the submitted ones. */
export const MY_NOTE_FILTERS = ["all", "drafts", "submitted"] as const;
export type MyNoteFilter = (typeof MY_NOTE_FILTERS)[number];

/** D-131: the Status filter of the person's own courses (LMS-02): every course, the ones still open, or the finished ones. */
export const MY_TRAINING_FILTERS = ["all", "open", "done"] as const;
export type MyTrainingFilter = (typeof MY_TRAINING_FILTERS)[number];

/** D-131: the Status filter of the consultant's notices (PLAT-04): the unread ones, or every one. */
export const MY_NOTICE_FILTERS = ["all", "unread"] as const;
export type MyNoticeFilter = (typeof MY_NOTICE_FILTERS)[number];

/** D-131: the Kind filter of the consultant's News and library (CONTENT-02): both shelves, or one. */
export const MY_LIBRARY_KINDS = ["all", "announcement", "article"] as const satisfies readonly ContentView[];
export type MyLibraryKind = (typeof MY_LIBRARY_KINDS)[number];

/** The most days GET /api/v1/me/schedule gives: six weeks, for a month's grid. */
export const SCHEDULE_MAX_DAYS = 42;

/** GET /api/v1/me/schedule?from&to: the person's own visits and facility sessions, not cancelled, in time order. Days are on the reader's clock. */
export interface MySchedule {
  from: string;
  to: string;
  today: string;
  visits: VisitSummary[];
  sessions: FacilitySession[];
}

/**
 * The tabs of Service logs (VISIT-19, D-99, D-128): every visit the person owes
 * in one list, the submitted ones waiting for review, the approved ones, and
 * every one there is, however old (D-139).
 */
export const SERVICE_LOG_VIEWS = ["all", "todo", "review", "approved"] as const;
export type ServiceLogView = (typeof SERVICE_LOG_VIEWS)[number];
/** The groups of the lists, in the order they show: To do runs sent back, late, then to submit. */
export const SERVICE_LOG_GROUPS = ["sent_back", "late", "to_submit", "review", "approved"] as const;
export type ServiceLogGroup = (typeof SERVICE_LOG_GROUPS)[number];
/** The groups the person still owes: To do, and the sidebar's count. */
export const SERVICE_LOG_OWED_GROUPS = ["sent_back", "late", "to_submit"] as const satisfies readonly ServiceLogGroup[];

/** One visit on Service logs, with where its service log stands. */
export interface MyServiceLogRow {
  visit: VisitSummary;
  group: ServiceLogGroup;
  /** Where the visit's own note stands; null with none. A note never holds a visit back (D-128). */
  note: "draft" | "submitted" | null;
  /** D-146: what was done, one line in the list; null until it is written. */
  servicesPerformed: string | null;
  /** When a visit not yet submitted is late: check-out plus the agency's hours (D-42). Null once submitted. */
  dueAt: LocalTime | null;
  /** APPR-02: the latest send-back, while the visit is sent back. */
  sentBack: ApprovalEntry | null;
  /** When the person last submitted it; null until then. */
  submittedAt: LocalTime | null;
  /** When it was approved, by a person or automatically; the visit's approvedBy names the person. */
  approvedAt: LocalTime | null;
}

/** What the person can sort their service logs by (D-155). `status` runs in the order of SERVICE_LOG_GROUPS, so what is owed is on top. */
export const MY_LOG_SORTS = ["visit", "client", "service", "status"] as const;
export type MyLogSort = (typeof MY_LOG_SORTS)[number];
/** What each view starts with. */
export const MY_LOG_SORT_START = { all: "status", todo: "status", review: "visit", approved: "-visit" } as const satisfies Record<ServiceLogView, string>;

/**
 * GET /api/v1/me/service-logs?view&month&service&client&sort&size&page: the person's own visits by where the service log stands,
 * sorted by `sort` (MY_LOG_SORTS) or as the view starts. Without `size` every one comes, on page 1.
 * POST /api/v1/me/service-logs/search (`ServiceLogSearch`) gives the individuals the words typed match.
 */
export interface MyServiceLogs {
  view: ServiceLogView;
  /** How many in each group and in all, for the month, service and individual asked. */
  counts: Record<ServiceLogGroup | "all", number>;
  /** What the person owes, whatever is asked. */
  owed: Record<(typeof SERVICE_LOG_OWED_GROUPS)[number], number>;
  items: MyServiceLogRow[];
  /** The page shown, and how many there are in all. */
  page: number;
  total: number;
  /** The individual asked for (?client=), to name on screen; null when none is. */
  client: ServiceLogPerson | null;
  today: string;
}

/** D-169: the status filter of Visits in the consultant app: their own visits, each with its service log. `todo` is what they owe, sent back too. */
export const MY_VISIT_VIEWS = ["all", "booked", "now", "todo", "review", "approved", "missed", "cancelled"] as const;
export type MyVisitView = (typeof MY_VISIT_VIEWS)[number];
export const myVisitStart = (view: MyVisitView): string => (view === "todo" || view === "booked" || view === "review" ? "visit" : "-visit");
/** One visit on Visits: `group` is where its log stands, null while it has none. */
export type MyVisitRow = Omit<MyServiceLogRow, "group"> & { group: ServiceLogGroup | null };
/** GET /api/v1/me/visits?view&month&service&client&who&sort&size&page. */
export interface MyVisits extends Omit<MyServiceLogs, "view" | "counts" | "items"> {
  view: MyVisitView;
  counts: Record<MyVisitView, number>;
  items: MyVisitRow[];
}

/** One visit or session's mileage and expenses. */
export interface TravelRow {
  id: string;
  kind: "visit" | "session";
  /** The client, or the facility of a session. */
  name: string;
  /** D-101: a visit's service, as the agency names it; null for a session. */
  serviceName: string | null;
  /** D-101: a session's service; null for a visit. */
  sessionService: PrivatePayService | null;
  day: string;
  miles: number;
  /** Null while no mileage rate covers the day. */
  mileageCents: number | null;
  expenses: { id: string; category: ExpenseCategory; amountCents: number; note: string | null; receipt: boolean }[];
  /** EXP-02 (D-103): miles changed from the worked-out distance, with the reason, and whether the visit's review still has to check it. */
  edit?: { workedOutMiles: number | null; reason: string | null; toCheck: boolean } | null;
}

/** GET /api/v1/me/travel?month=YYYY-MM: the month's mileage and expenses, newest first. */
export interface MyTravel {
  month: string;
  today: string;
  items: TravelRow[];
  totals: { miles: number; mileageCents: number; expensesCents: number };
  /** D-101: what a mile pays today, in thousandths of a dollar. Null while no rate is set. */
  rateMills: number | null;
}
