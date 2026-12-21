// The Reports home (DASH-01, D-106): a graph for each report, over a range of
// months, with the same months before it to compare. Counts and sums only: no
// client is named, so the page and its API carry no client detail.
import type { IncidentKind } from "./incidents.ts";

/** How many months the Reports home covers. The first is the default. */
export const TREND_RANGES = [6, 3, 12] as const;
export type TrendRange = (typeof TREND_RANGES)[number];

/** How many weeks "Authorizations ending" looks ahead on the Reports home. */
export const TREND_AHEAD_WEEKS = 8;

/**
 * A value for each month of the range (`now`), and for each month of the same
 * length of time just before it (`before`). The last month of each is cut at
 * the same day of the month as today, so a month under way is set against the
 * same days of its month before.
 */
export interface TrendPair {
  now: number[];
  before: number[];
}

/** The months of a range, oldest first, as YYYY-MM, and the days they cover. */
export interface TrendSpan {
  months: string[];
  from: string;
  /** The last day counted, as YYYY-MM-DD. */
  to: string;
}

/** A thing on the Reports home that needs someone to act, most urgent first. */
export type ReportLook =
  | { kind: "authorizations"; count: number; days: number }
  | { kind: "credentials"; count: number }
  | { kind: "deadlines"; count: number }
  | { kind: "billing_missing"; count: number }
  | { kind: "billing_short"; count: number; month: string }
  | { kind: "supervision"; count: number; month: string };

/** GET /api/v1/reports/trends?months=3|6|12 */
export interface ReportTrends {
  today: string;
  range: TrendRange;
  now: TrendSpan;
  before: TrendSpan;
  look: ReportLook[];
  /** Hours delivered (visits and facility sessions) and the target to date, by the region of the person who did them. */
  hours: Array<{ region: string; hours: TrendPair; target: TrendPair }>;
  /** Visits that took place, and those verified, by region. */
  verification: Array<{ region: string; visits: TrendPair; verified: TrendPair }>;
  /** Referrals received; those answered, and the minutes to answer them all together. */
  referrals: { received: TrendPair; answered: TrendPair; answerMinutes: TrendPair };
  /** Looks ahead, whatever the range: each week from today, and those with a new authorization asked for or on file. */
  authorizations: { weeks: string[]; asked: number[]; notAsked: number[]; days: number; endingSoon: number; notAskedSoon: number };
  crisis: { calls: TrendPair };
  /** Ended months only, by the month of service: the range ends with last month. */
  billing: { now: TrendSpan; before: TrendSpan; paidCents: TrendPair; awaitingCents: TrendPair; shortCents: TrendPair };
  /** Share of assigned courses done, at the end of each month. Credentials are as of today. */
  training: { assigned: TrendPair; done: TrendPair; expired: number; expiring: number };
  /** Null for a reader who may not see the report behind it. */
  deadlines: { onTime: TrendPair; late: TrendPair } | null;
  /** The three kinds with the most incidents in the last 24 months, then every other kind as one (kind null). */
  incidents: Array<{ kind: IncidentKind | null; count: TrendPair }> | null;
  /** People who delivered hours, and those who met the supervision target. A month under way counts the minutes only. */
  supervision: { people: TrendPair; met: TrendPair } | null;
}
