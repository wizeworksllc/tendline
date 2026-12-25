// VISIT-31 (D-153): an authorization's units, month by month. The units it
// authorizes cover its whole time, so a month's target is worked out here and
// nobody types it.
import type { ServiceUnit, UsageNumbers, UsageResult, UsageLine, UsageStep } from "@tendline/contracts";
import { nextMonth } from "./billing.ts";

const DAY_MS = 86_400_000;
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** How much of `month` the dates cover, both days included: 1 is all of it. */
function covered(start: string, end: string, month: string): number {
  const first = utc(`${month}-01`);
  const after = utc(`${nextMonth(month)}-01`);
  const from = Math.max(first, utc(start));
  const to = Math.min(after, utc(end) + DAY_MS);
  return to <= from ? 0 : (to - from) / (after - first);
}

export interface AuthorizationTerms {
  startDate: string;
  endDate: string;
  unitsAuthorized: number;
}

/** How many months the dates cover. A part of a month counts by its days. */
export function monthsCovered({ startDate, endDate }: Pick<AuthorizationTerms, "startDate" | "endDate">): number {
  let sum = 0;
  for (let m = startDate.slice(0, 7); m <= endDate.slice(0, 7); m = nextMonth(m)) sum += covered(startDate, endDate, m);
  return sum;
}

/** The units authorized for one month: the total divided by its months. A part of a month gets its share by days. */
export function authorizedInMonth(a: AuthorizationTerms, month: string): number {
  const months = monthsCovered(a);
  return months > 0 ? round2((a.unitsAuthorized / months) * covered(a.startDate, a.endDate, month)) : 0;
}

/** The smallest amount a visit can bill, so a target that does not divide evenly is not short for ever. */
const STEP: Record<ServiceUnit, number> = { hour: 0.25, "15min": 1, day: 1, visit: 1 };

/** Below the target is short, above it is over. */
export function usageResult(n: Pick<UsageNumbers, "authorized" | "scheduled">, unit: ServiceUnit): { result: UsageResult; gap: number } {
  const gap = round2(n.authorized - n.scheduled);
  if (Math.abs(gap) < STEP[unit]) return { result: "on_track", gap: 0 };
  return gap > 0 ? { result: "short", gap } : { result: "over", gap: -gap };
}

/** What a unit is on the cards: 15-minute units and hours add up as hours; days and visits stay apart. */
export type CardUnit = Exclude<ServiceUnit, "15min">;
const inCardUnit = (n: number, unit: ServiceUnit) => (unit === "15min" ? n / 4 : n);

export interface UsageTotal {
  unit: CardUnit;
  numbers: UsageNumbers;
  short: number;
  over: number;
  /** Individuals, each counted once. */
  shortFor: number;
  overFor: number;
}

/** The rows added up, one total for each unit. Short and over stay apart: one person's extra hours never hide another's missing ones. */
export function usageTotals(rows: UsageLine[]): UsageTotal[] {
  const units: CardUnit[] = ["hour", "day", "visit"];
  return units.flatMap((unit) => {
    const mine = rows.filter((r) => (r.service.unit === "15min" ? "hour" : r.service.unit) === unit);
    if (!mine.length) return [];
    const add = (of: (r: UsageLine) => number) => round2(mine.reduce((sum, r) => sum + inCardUnit(of(r), r.service.unit), 0));
    const step = (s: UsageStep) => add((r) => r.numbers[s]);
    const people = (result: UsageResult) => new Set(mine.filter((r) => r.result === result).map((r) => r.client.id)).size;
    return [
      {
        unit,
        numbers: { authorized: step("authorized"), scheduled: step("scheduled"), completed: step("completed"), used: step("used"), approved: step("approved") },
        short: add((r) => (r.result === "short" ? r.gap : 0)),
        over: add((r) => (r.result === "over" ? r.gap : 0)),
        shortFor: people("short"),
        overFor: people("over"),
      },
    ];
  });
}
