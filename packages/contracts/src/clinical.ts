// Clinical work from T&K's scope brief (D-68): report deadlines (RPT), goals
// and goal data (GOAL) and supervision (SUP). Each fixed list here has its
// English and Spanish words in @tendline/i18n (terms).
import type { PlanType } from "./index.ts";

// ---------------------------------------------------------------------------
// RPT: clinical report deadlines (D-69)

/** RPT-01: a report repeats every 1 to 12 months, or is due once (null). */
export const REPORT_EVERY_MONTHS_MAX = 12;
/** RPT-03: the writer and their supervisor hear this many days before the due day, always. */
export const REPORT_ALERT_DAYS = [60, 30] as const;
/** RPT-03: the agency may add up to this many more days, each from 1 to 120. */
export const REPORT_EXTRA_ALERT_DAYS = { max: 4, range: [1, 120] } as const;

/**
 * RPT-02: where a due report stands. "not_started" until a plan of its kind is
 * being written; "late" once its day has passed unmet; "met" when a plan of its
 * kind was made final on or before the day, "met_late" after it.
 */
export const REPORT_DUE_STATES = ["not_started", "in_progress", "late", "met", "met_late"] as const;
export type ReportDueState = (typeof REPORT_DUE_STATES)[number];

/** A kind of report: the plan template it is written from. */
export interface ReportKind {
  id: string;
  type: PlanType;
  name: string;
}

/** RPT-02: one due report. */
export interface ReportDue {
  id: string;
  scheduleId: string;
  /** The client as the reader may see them (CLIENT-01): every row here is one of the reader's clients. */
  client: { id: string; firstName: string; lastName: string };
  kind: ReportKind;
  writer: { id: string; name: string };
  dueOn: string;
  state: ReportDueState;
  /** The agency's day it was met. */
  metOn: string | null;
  /** The plan that met it, or the one being written for it. */
  planId: string | null;
}

/** RPT-01: one report schedule on a client. */
export interface ReportDeadline {
  id: string;
  kind: ReportKind;
  writer: { id: string; name: string };
  firstDue: string;
  /** Null: due once. */
  everyMonths: number | null;
  /** The report it waits on now; null once a one-time report is met. */
  next: ReportDue | null;
}

/** GET /api/v1/clients/:id/report-deadlines: the client's running schedules and their reports so far. */
export interface ClientReportDeadlines {
  items: ReportDeadline[];
  /** Every due report of the running schedules, newest due day first. */
  history: ReportDue[];
  /** Who may be named as the writer: active staff who write plans. */
  writers: { id: string; name: string }[];
  /** The kinds a new schedule can use: templates with no running schedule on this client. */
  kinds: ReportKind[];
}

/** POST /api/v1/clients/:id/report-deadlines, and PATCH .../report-deadlines/:id (writer and repeat only). */
export interface ReportDeadlineInput {
  templateId: string;
  writerId: string;
  firstDue: string;
  everyMonths: number | null;
}

/** RPT-04: one writer's reports due in a month. */
export interface ReportsOnTimeRow {
  writer: { id: string; name: string };
  /** Reports due in the month. */
  due: number;
  /** Met on or before their day. */
  onTime: number;
  /** Met after their day, or still not met and past it. */
  late: number;
  /** Not met and their day has not come. */
  open: number;
}

/** GET /api/v1/reports/deadlines?month=&writer= (RPT-04). */
export interface ReportDeadlinesReport {
  month: string;
  today: string;
  /** Not met yet, late first, then by due day. Owner and Operations see every one; a supervisor, their team's and their own. */
  open: ReportDue[];
  /** RPT-04: each writer's on-time rate for the month. */
  byWriter: ReportsOnTimeRow[];
  totals: Omit<ReportsOnTimeRow, "writer">;
  /** The writer the list is narrowed to (?writer=). */
  writer: { id: string; name: string } | null;
}

/** GET /api/v1/me/reports-due: the person's own next reports (RPT-04, Today). */
export interface MyReportsDue {
  items: ReportDue[];
  total: number;
}

/** GET and PATCH /api/v1/settings/report-alerts (RPT-03). */
export interface ReportAlertSettings {
  /** Always sent: 60 and 30. */
  fixed: readonly number[];
  /** The agency's own, largest first. */
  extra: number[];
}
