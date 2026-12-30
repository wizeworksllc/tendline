// VISIT-31 (D-153): how much of each authorization's month is booked, done and
// approved. Units only, never money: consultants read it too.
import type { ClientService, ServiceUnit, UnitsPeriod } from "./index.ts";

/** Who does a service: the role of the person who does its visits. A BCBA is a supervisor. */
export const USAGE_WHO = ["consultant", "supervisor"] as const;
export type UsageWho = (typeof USAGE_WHO)[number];

/** The cards on top of Service logs, in order. */
export const USAGE_CARDS = ["all", ...USAGE_WHO] as const;
export type UsageCard = (typeof USAGE_CARDS)[number];

/** How a month stands against what is authorized. */
export const USAGE_RESULTS = ["short", "over", "on_track"] as const;
export type UsageResult = (typeof USAGE_RESULTS)[number];

/** The five numbers, in the order they are shown. Each holds the ones after it, except Authorized, which is the target. */
export const USAGE_STEPS = ["authorized", "scheduled", "completed", "used", "approved"] as const;
export type UsageStep = (typeof USAGE_STEPS)[number];
export type UsageNumbers = Record<UsageStep, number>;

/** What the Usage list can be sorted by (D-155). `result` is the order the API gives: short first, the largest gap first. */
export const USAGE_SORTS = ["result", "client", "service", "staff", ...USAGE_STEPS] as const;
export type UsageSort = (typeof USAGE_SORTS)[number];

/** One authorization in one month, in its service's own unit. */
export interface UsageLine {
  /** The authorization's ID, its newest version. */
  id: string;
  client: { id: string; firstName: string; lastName: string; uci: string | null };
  service: { name: string; code: string; unit: ServiceUnit; kind: ClientService | null };
  who: UsageWho;
  /** Who does its visits, the one with the most first. Empty when none is booked. */
  staff: { id: string; name: string }[];
  numbers: UsageNumbers;
  result: UsageResult;
  /** How far from the target: units short, units over, or 0. */
  gap: number;
}

export interface UsageMonth {
  /** "2026-12" */
  month: string;
  today: string;
  /** Short first, the largest gap first, then over, then on track. */
  rows: UsageLine[];
}

/** One authorization, month by month. */
export interface UsageDetail {
  month: string;
  today: string;
  row: UsageLine;
  /** D-177: `unitsPeriod` says how its center writes `units`. `perMonth` is the target of a whole month. */
  authorization: { number: string; startDate: string; endDate: string; units: number; unitsPeriod: UnitsPeriod; months: number; perMonth: number };
  /** From its first month to this one, or to the month asked for when that is later. */
  months: { month: string; numbers: UsageNumbers; result: UsageResult; gap: number }[];
}
