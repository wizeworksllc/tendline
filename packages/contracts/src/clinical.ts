// Clinical work from T&K's scope brief (D-68): report deadlines (RPT), goals
// and goal data (GOAL) and supervision (SUP). Each fixed list here has its
// English and Spanish words in @tendline/i18n (terms).
import type { ClientService, PlanType } from "./index.ts";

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

// ---------------------------------------------------------------------------
// GOAL-01 to GOAL-05 (D-72): goals and the data taken for them during visits.

/** How a goal is measured: times it happened, times an hour of the visit, minutes it lasted, or percent of trials correct. */
export const GOAL_METHODS = ["count", "rate", "duration", "trials"] as const;
export type GoalMethod = (typeof GOAL_METHODS)[number];
/** A paused goal takes no data; a met one is kept with its history. */
export const GOAL_STATUSES = ["active", "paused", "met"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];
/** Whether the value should reach the target (asking for a break) or stay under it (aggression). */
export const GOAL_DIRECTIONS = ["at_least", "at_most"] as const;
export type GoalDirection = (typeof GOAL_DIRECTIONS)[number];
/** What changed on a goal, as marked on its chart. */
export const GOAL_CHANGE_KINDS = ["added", "target", "edited", "paused", "resumed", "met"] as const;
export type GoalChangeKind = (typeof GOAL_CHANGE_KINDS)[number];
/** The most visits in a row a goal can ask for before it counts as met. */
export const GOAL_MET_AFTER_MAX = 20;
/** The largest target: 9999.9 (a count, a rate, minutes or a percent). */
export const GOAL_TARGET_MAX = 9999.9;
export const GOAL_NAME_MAX = 200;
export const GOAL_MEASURE_MAX = 300;
/** Per visit: at most 999 times or trials of each kind, and a day of seconds. */
export const GOAL_MAX_COUNT = 999;
export const GOAL_MAX_SECONDS = 86_400;
/** GOAL-04: the periods a goal's chart covers, in months; 0 is every visit. */
export const GOAL_PERIODS = [3, 6, 12, 0] as const;
export type GoalPeriod = (typeof GOAL_PERIODS)[number];

export interface Goal {
  id: string;
  name: string;
  /** What is measured, in the BCBA's words. */
  measure: string;
  method: GoalMethod;
  service: ClientService;
  target: number;
  direction: GoalDirection;
  /** Visits in a row at the target before it counts as met. */
  metAfter: number;
  status: GoalStatus;
  /** GOAL-06 (D-87): the family reads it in the portal while it is active or met. On unless the BCBA turns it off. */
  shownToFamily: boolean;
  /** Agency days. */
  addedOn: string;
  changedOn: string;
}

/** What was taken for one goal in one visit. Count and seconds for count, rate and duration; correct and incorrect for trials. */
export interface GoalData {
  goalId: string;
  count: number;
  seconds: number;
  correct: number;
  incorrect: number;
}

/** GOAL-02: a goal as the consultant app shows it during a visit, with what is taken so far. */
export interface VisitGoal {
  goal: Pick<Goal, "id" | "name" | "measure" | "method" | "target" | "direction">;
  data: GoalData;
  /** Data was taken for it in this visit, even a zero; a goal never touched draws no point. */
  taken: boolean;
}

/** PUT /api/v1/visits/:id/goals: every goal's data as it stands. A repeat is the same write. */
export interface VisitGoals {
  items: VisitGoal[];
}

/** GET /api/v1/visits/:id/goals (GOAL-03): each goal taken in the visit, with its value; null when it has none (a rate with no check-out, trials with none tried). */
export interface VisitGoalValues {
  items: { goal: VisitGoal["goal"]; value: number | null; of: number | null }[];
}

/** GOAL-03: one visit's value for a goal. */
export interface GoalPoint {
  visitId: string;
  /** The visit's agency day. */
  day: string;
  /** Count, count an hour, minutes, or percent correct; one decimal. */
  value: number;
  /** Trials, or minutes of visit for a rate, so a reader can weigh the value. */
  of: number | null;
}

export interface GoalChange {
  on: string;
  kind: GoalChangeKind;
  /** The target from that day, for a change of target or a new goal. */
  target: number | null;
  by: string | null;
}

/** GET /api/v1/clients/:id/goals (GOAL-01). */
export interface ClientGoals {
  items: (Goal & {
    /** The latest visit's value, and how many visits have data. */
    last: GoalPoint | null;
    points: number;
    /** The last metAfter values all at the target. */
    reached: boolean;
  })[];
}

/** GET /api/v1/goals/:id?months= (GOAL-04): the goal, its values over the period and its changes. */
export interface GoalDetail {
  goal: Goal;
  client: { id: string; firstName: string; lastName: string };
  months: GoalPeriod;
  /** The first day the period covers, or null for every visit. */
  from: string | null;
  today: string;
  points: GoalPoint[];
  changes: GoalChange[];
  reached: boolean;
  /** Any visit, in or before the period, has data: the method then stays. */
  hasData: boolean;
}

/** POST /api/v1/clients/:id/goals and PATCH /api/v1/goals/:id. */
export interface GoalInput {
  name: string;
  measure: string;
  method: GoalMethod;
  service: ClientService;
  target: number;
  direction: GoalDirection;
  metAfter: number;
}

/** POST /api/v1/goals/:id/family (GOAL-06): whether the family sees the goal in the portal. */
export interface GoalFamilyInput {
  shown: boolean;
}

/** GOAL-06 (D-87): the goal states a family sees. A paused goal is hidden from them until it is resumed. */
export const PORTAL_GOAL_STATUSES = ["active", "met"] as const satisfies readonly GoalStatus[];
export type PortalGoalStatus = (typeof PORTAL_GOAL_STATUSES)[number];
/** GOAL-06 (D-87): the months of values each goal's chart covers in the portal. */
export const PORTAL_GOAL_MONTHS = 6;

/**
 * GOAL-06: a goal as a family reads it. Values by visit day only: no visit, no
 * service, no staff name, no note.
 */
export interface PortalGoal {
  id: string;
  clientId: string;
  name: string;
  measure: string;
  method: GoalMethod;
  target: number;
  direction: GoalDirection;
  status: PortalGoalStatus;
  /** The first day the chart covers: PORTAL_GOAL_MONTHS back, or the day the goal was added when that is later. */
  from: string;
  /** The day it was marked met, for a met goal. */
  metOn: string | null;
  points: { day: string; value: number; of: number | null }[];
  changes: { on: string; kind: GoalChangeKind }[];
}

/** GET /api/v1/portal/goals (GOAL-06): the goals of every client this person is family for. */
export interface PortalGoals {
  today: string;
  items: PortalGoal[];
}

/** GOAL-05: the chosen goals' values for the CSV and the PDF (/clients/:id/goals/csv|pdf?goals=&from=&to=). */
export interface GoalExport {
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  from: string;
  to: string;
  goals: { goal: Goal; points: GoalPoint[]; changes: GoalChange[] }[];
}

// SUP-01 to SUP-03 (D-71): supervision of the people who deliver visits.

/** SUP-01: one person, or several at once. */
export const SUPERVISION_KINDS = ["individual", "group"] as const;
export type SupervisionKind = (typeof SUPERVISION_KINDS)[number];
/** SUP-01: where it happened. */
export const SUPERVISION_MODES = ["in_person", "remote"] as const;
export type SupervisionMode = (typeof SUPERVISION_MODES)[number];
/** SUP-03: a person's month against the target. A badge: one or two words. */
export const SUPERVISION_STATES = ["met", "short", "no_hours"] as const;
export type SupervisionState = (typeof SUPERVISION_STATES)[number];
/** SUP-01, SUP-02: the limits the API holds a log and the target to. */
export const SUPERVISION_LIMITS = {
  minutes: [5, 480],
  people: 12,
  notes: 2000,
  /** Supervised minutes as a share of delivered hours, in percent. */
  percent: [1, 50],
  meetings: [0, 10],
} as const;
/** SUP-02 (D-71): the target at first: 5% of delivered hours and 2 meetings a month. */
export const SUPERVISION_DEFAULTS = { percent: 5, meetings: 2 } as const;

/** GET/PATCH /api/v1/settings/supervision (SUP-02). */
export interface SupervisionSettings {
  percent: number;
  meetings: number;
}

/** SUP-01: one supervision as the reader may see it. */
export interface Supervision {
  id: string;
  day: string;
  minutes: number;
  kind: SupervisionKind;
  mode: SupervisionMode;
  supervisor: { id: string; name: string };
  people: { id: string; name: string }[];
  /** The client observed, when there was one and the reader sees the client (CLIENT-01). */
  client: { id: string; firstName: string; lastName: string } | null;
  notes: string | null;
  /** The reader may change or remove it: Owner, Operations, or the supervisor who led it. */
  canChange: boolean;
}

/** POST /api/v1/supervision and PATCH /api/v1/supervision/:id (SUP-01). */
export interface SupervisionInput {
  /** Owner and Operations name who led it; a BCBA leads their own. */
  supervisorId?: string;
  staffIds: string[];
  day: string;
  minutes: number;
  kind: SupervisionKind;
  mode: SupervisionMode;
  clientId?: string | null;
  notes?: string | null;
}

/** SUP-03: one person's month. */
export interface SupervisionRow {
  person: { id: string; name: string };
  supervisor: { id: string; name: string } | null;
  /** Hours of visits and facility sessions delivered in the month, as the Hours report counts them. */
  hours: number;
  minutes: number;
  /** The supervised minutes the month's hours call for. */
  targetMinutes: number;
  /** Supervised minutes as a share of delivered hours, in percent; null with no hours. */
  share: number | null;
  meetings: number;
  state: SupervisionState;
}

/** GET /api/v1/reports/supervision?month&team=me (SUP-03): each person who needs supervision, then the month's log. */
export interface SupervisionReport {
  month: string;
  today: string;
  target: SupervisionSettings;
  rows: SupervisionRow[];
  logs: Supervision[];
  /** Who can be picked as supervised: active people with the Consultant role, the reader's team for a BCBA. */
  people: { id: string; name: string }[];
  /** Who can be named as leading it; only the reader for a BCBA. */
  supervisors: { id: string; name: string }[];
  /** The clients the reader may name as observed (CLIENT-01). */
  clients: { id: string; firstName: string; lastName: string }[];
  canLog: boolean;
}

/**
 * SUP-03 (D-85): a consultant's own month, in the consultant app. Met as in the
 * report; a month still running that is not met yet is on track while the
 * minutes reach the share so far (only meetings are to come), else behind; a
 * month that has ended short is short. A badge: one or two words.
 */
export const MY_SUPERVISION_STATES = ["met", "on_track", "behind", "short", "no_hours"] as const;
export type MySupervisionState = (typeof MY_SUPERVISION_STATES)[number];

/** SUP-03: one month of the signed-in person's supervision. */
export interface MySupervisionMonth {
  month: string;
  /** Hours of visits and facility sessions delivered in the month, as the Hours report counts them. */
  hours: number;
  minutes: number;
  targetMinutes: number;
  /** Supervised minutes as a share of delivered hours, in percent; null with no hours. */
  share: number | null;
  meetings: number;
  state: MySupervisionState;
}

/** SUP-03: one supervision the signed-in person was in. Who else was there is left out. */
export interface MySupervisionEntry {
  id: string;
  day: string;
  minutes: number;
  kind: SupervisionKind;
  mode: SupervisionMode;
  supervisor: { id: string; name: string };
  /** The client observed, only when the reader sees the client (CLIENT-01); the notes follow the same scope. */
  client: { id: string; firstName: string; lastName: string } | null;
  notes: string | null;
}

/** GET /api/v1/me/supervision?month=YYYY-MM (SUP-03, D-85): the signed-in person's supervision. */
export interface MySupervision {
  /** Whether the reader needs supervision: the Consultant role (D-71). */
  needed: boolean;
  /** The month shown, the current one unless asked for one of the months listed. */
  month: string;
  today: string;
  target: SupervisionSettings;
  /** The person's supervisor on their staff record. */
  supervisor: { id: string; name: string } | null;
  /** This month and the ones before it, newest first (REPORT_MONTHS). */
  months: MySupervisionMonth[];
  /** The month shown's supervision, newest first. */
  entries: MySupervisionEntry[];
}
