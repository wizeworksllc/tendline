// The month-end worksheet (BILL-01 to BILL-04). Turns one Regional Center's
// visits for a month into the lines to enter in eBilling, and holds what may
// not be billed, with the reason. The rules come from regional-center-billing.md:
// bill only approved visits, only within the authorization's dates, never more
// units than authorized (the excess is held), and every line names its visits.
import { VISIT_DELIVERED_STATUSES, type BillingHoldReason, type VisitStatus } from "@tendline/contracts";

export interface BillVisit {
  id: string;
  clientId: string;
  authorizationId: string;
  /** The agency's local day and clock of the visit. */
  day: string;
  start: string;
  end: string;
  units: number | null;
  status: VisitStatus;
}

export interface BillAuthorization {
  id: string;
  vendorServiceId: string;
  startDate: string;
  endDate: string;
  /** The limit: this month's when its Regional Center writes units for each month (D-177), else all of them. */
  unitsAuthorized: number;
  /** Units already counted against the limit: they count first. */
  unitsBefore: number;
}

export interface BillRate {
  vendorServiceId: string;
  rateCents: number;
  effectiveFrom: string;
}

export interface WorksheetLine {
  clientId: string;
  authorizationId: string;
  /** Units per day, in day order. */
  days: { day: string; units: number }[];
  units: number;
  /** The rate of every visit on the line, or null when the rate changed during the month. */
  rateCents: number | null;
  amountCents: number;
  visitIds: string[];
  /** BILL-04: days with two visits whose times overlap. The line still bills; someone should look. */
  duplicateDays: string[];
}

export interface HeldVisit {
  visitId: string;
  clientId: string;
  authorizationId: string;
  day: string;
  units: number;
  reason: BillingHoldReason;
}

/** Scheduled, in-progress and cancelled visits bill nothing yet. */
const DELIVERED: readonly VisitStatus[] = VISIT_DELIVERED_STATUSES;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The rate in force on a day: the latest one that started on or before it. */
export function rateOn(rates: BillRate[], vendorServiceId: string, day: string): number | null {
  let best: BillRate | null = null;
  for (const r of rates) {
    if (r.vendorServiceId !== vendorServiceId || r.effectiveFrom > day) continue;
    if (!best || r.effectiveFrom > best.effectiveFrom) best = r;
  }
  return best?.rateCents ?? null;
}

/** One center's month: the lines to bill, one per client and authorization, and the held visits. */
export function buildWorksheet(visits: BillVisit[], auths: BillAuthorization[], rates: BillRate[]): { lines: WorksheetLine[]; held: HeldVisit[] } {
  const byId = new Map(auths.map((a) => [a.id, a]));
  const used = new Map(auths.map((a) => [a.id, a.unitsBefore]));
  const lines = new Map<string, WorksheetLine>();
  // Per line: the rates seen, and each visit's time, to find overlaps.
  const seen = new Map<string, Set<number>>();
  const spans = new Map<string, { day: string; start: string; end: string }[]>();
  const held: HeldVisit[] = [];
  const hold = (v: BillVisit, units: number, reason: BillingHoldReason) =>
    held.push({ visitId: v.id, clientId: v.clientId, authorizationId: v.authorizationId, day: v.day, units: round2(units), reason });

  const sorted = visits
    .filter((v) => DELIVERED.includes(v.status) && (v.units ?? 0) > 0)
    .sort((a, b) => (a.day + a.start).localeCompare(b.day + b.start));

  for (const v of sorted) {
    const units = v.units!;
    const auth = byId.get(v.authorizationId);
    if (v.status !== "approved") {
      hold(v, units, "not_approved");
      continue;
    }
    if (!auth || v.day < auth.startDate || v.day > auth.endDate) {
      hold(v, units, "outside_dates");
      continue;
    }
    const rate = rateOn(rates, auth.vendorServiceId, v.day);
    if (rate === null) {
      hold(v, units, "no_rate");
      continue;
    }
    const left = round2(auth.unitsAuthorized - (used.get(auth.id) ?? 0));
    if (left <= 0) {
      hold(v, units, "over_units");
      continue;
    }
    const billed = Math.min(units, left);
    if (billed < units) hold(v, units - billed, "over_units");
    used.set(auth.id, round2((used.get(auth.id) ?? 0) + billed));

    let line = lines.get(auth.id);
    if (!line) {
      line = { clientId: v.clientId, authorizationId: auth.id, days: [], units: 0, rateCents: rate, amountCents: 0, visitIds: [], duplicateDays: [] };
      lines.set(auth.id, line);
      seen.set(auth.id, new Set());
      spans.set(auth.id, []);
    }
    const last = line.days.at(-1);
    if (last?.day === v.day) last.units = round2(last.units + billed);
    else line.days.push({ day: v.day, units: billed });
    const times = spans.get(auth.id)!;
    if (times.some((s) => s.day === v.day && s.start < v.end && v.start < s.end) && !line.duplicateDays.includes(v.day)) line.duplicateDays.push(v.day);
    times.push({ day: v.day, start: v.start, end: v.end });
    line.units = round2(line.units + billed);
    line.amountCents += Math.round(billed * rate);
    seen.get(auth.id)!.add(rate);
    line.visitIds.push(v.id);
  }

  return {
    lines: [...lines.values()].map((l) => ({ ...l, rateCents: seen.get(l.authorizationId)!.size === 1 ? l.rateCents : null })),
    held,
  };
}

/** "2026-11" → "2026-11-01". */
export const monthStart = (month: string) => `${month}-01`;

/** The month after: "2026-12" → "2027-01". */
export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** The month before: "2027-01" → "2026-12". */
export function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}
