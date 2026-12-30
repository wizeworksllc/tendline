// DASH-01, VISIT-01 (D-173): the numbers on Today, in the office app and the
// consultant app. Both pages have the same parts, so they share these shapes.
import type { GoalMethod, LocalTime, ReferralStatus, ServiceUnit, StaffRole, UnitsPeriod } from "./index.ts";

/** The roles whose numbers are the whole agency's, and who open its Regional Centers. A supervisor's are their team's. */
export const WHOLE_AGENCY_ROLES = ["owner", "operations", "billing"] as const satisfies readonly StaffRole[];
export const seesWholeAgency = (roles: readonly StaffRole[]) => roles.some((r) => WHOLE_AGENCY_ROLES.some((w) => w === r));

/** How many days the large chart covers. A year is 52 whole weeks, one point a week. */
export const BOARD_RANGES = [7, 28, 364] as const;
export type BoardRange = (typeof BOARD_RANGES)[number];
export const BOARD_RANGE_START = 28 satisfies BoardRange;
/** The range the address or the API query asks for; the usual one when it names none. */
export const boardRange = (asked: string | undefined): BoardRange => BOARD_RANGES.find((r) => String(r) === asked) ?? BOARD_RANGE_START;

/** The numbers over the chart. The office sees what is billed, a consultant their miles and never money. */
export const BOARD_METRICS = ["hours", "visits", "on_time", "billed", "miles"] as const;
export type BoardMetric = (typeof BOARD_METRICS)[number];

/** One number, day by day (week by week for a year), against the same time just before. */
export interface BoardSeries {
  metric: BoardMetric;
  /** Null: nothing to measure that day, such as logs on time on a day with no visits. */
  now: (number | null)[];
  before: (number | null)[];
  total: number | null;
  totalBefore: number | null;
}

/** Whole days only: it ends with yesterday, on the agency's calendar (D-26). */
export interface BoardTrend {
  range: BoardRange;
  /** The first day of each point. */
  days: string[];
  daysBefore: string[];
  series: BoardSeries[];
}

/** DASH-04: the month's hours, day by day, against the target. */
export interface BoardMonth {
  /** Every day of the month. */
  days: string[];
  today: string;
  /** Hours done by the end of each day, up to today. */
  done: number[];
  /** Hours done and booked by the end of each day, from today on. */
  booked: number[];
  /** Hours needed by the end of each day; null when nobody has a target. */
  needed: number[] | null;
}

/** The last four weeks: for each weekday (Monday first) the 24 hours of the day. */
export interface BoardBusy {
  weeks: number;
  /** Office: visits under way at once, on average. Consultant: in how many of the weeks they worked that hour. */
  grid: number[][];
}

/** VISIT-31: a month's hours done against the hours authorized, for a Regional Center or an individual. */
export interface BoardHours {
  id: string;
  name: string;
  done: number;
  authorized: number;
  /** What must be done by the end of today. */
  byToday: number;
}

export interface BoardAuthorization {
  id: string;
  client: { id: string; firstName: string; lastName: string };
  service: string;
  unit: ServiceUnit;
  authorized: number;
  /** This month's when they are for each month (D-177). */
  left: number;
  unitsPeriod: UnitsPeriod;
  endDate: string;
  daysLeft: number;
}

/** How far ahead Today looks for authorizations that end. */
export const BOARD_ENDING_DAYS = 60;
/** Logs that wait for review, by age: today, 1, 2, 3 and 4 days, and 5 days or more. */
export const BOARD_WAIT_AGES = 6;
/** A log that has waited this many days needs a look. */
export const BOARD_WAIT_LONG = 4;
/** The visits under way in the last hours: one bar for each 15 minutes. */
export const BOARD_NOW_BARS = 20;
export const BOARD_NOW_MINUTES = 15;
/** New referrals are counted over this many days. */
export const BOARD_REFERRAL_DAYS = 28;

export interface BoardUnderWay {
  id: string;
  client: { firstName: string; lastName: string };
  staff: string;
  /** Since check-in. */
  minutes: number;
  booked: number;
  /** Until the booked end; below 0 once it is past. */
  left: number;
}

/** GET /api/v1/today/board?range=7|28|364. A part is null when the reader's roles don't open it. */
export interface TodayBoard {
  today: string;
  now: LocalTime;
  trend: BoardTrend;
  /** VISIT-01. */
  rightNow: { underWay: number; ofToday: number; bars: number[]; visits: BoardUnderWay[] } | null;
  month: BoardMonth;
  busy: BoardBusy;
  centers: BoardHours[];
  /** APPR-01: how many logs wait for this reader's review, by age. */
  waiting: number[] | null;
  /** AUTH-04. */
  ending: { total: number; items: BoardAuthorization[] } | null;
  /** Who has the most booked hours today. */
  people: { id: string; name: string; photoId: string | null; hours: number }[] | null;
  /** REF-04: the referrals of the last days, and the next answer due. */
  referrals: { received: number; answered: number; accepted: number; started: number; toAnswer: number; nextDue: LocalTime | null } | null;
}

export interface BoardWeekDay {
  day: string;
  booked: number;
  done: number;
}

export interface BoardGoal {
  id: string;
  name: string;
  method: GoalMethod;
  client: { id: string; firstName: string; lastName: string };
  /** The last visits with a value, oldest first. */
  values: number[];
  target: number;
}
/** A goal's chart on Today holds this many visits. */
export const BOARD_GOAL_VISITS = 10;

/** GET /api/v1/me/board?range=7|28|364: the same page for the person's own work. Units and hours, never money. */
export interface MyBoard {
  today: string;
  now: LocalTime;
  trend: BoardTrend;
  month: BoardMonth;
  busy: BoardBusy;
  /** The person's individuals, furthest behind first; every visit they get counts, whoever does it. */
  people: BoardHours[];
  week: BoardWeekDay[];
  units: { total: number; items: BoardAuthorization[] };
  /** Null when the person's roles don't read goals. */
  goals: { total: number; items: BoardGoal[] } | null;
  /** Service logs of the last four weeks, and every older one still open. */
  logs: { toFinish: number; sentBack: number; withOffice: number; approved: number };
}

/** The referral statuses that mean the agency said yes. */
export const REFERRAL_ACCEPTED = ["accepted"] as const satisfies readonly ReferralStatus[];
