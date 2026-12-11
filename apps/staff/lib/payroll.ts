// PAY-01, PAY-02: how pay periods read on screen. Shared by the list and the period page.
import { isSessionLine, type PayLine, type PayPeriodSummary } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { formatShortDay } from "./format";

const range = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const utc = (isoDay: string) => new Date(`${isoDay}T00:00:00Z`);

/** "Jan 1 – 14, 2026", or "Dec 28, 2025 – Jan 10, 2026" across a year. */
export const periodLabel = (p: { startsOn: string; endsOn: string }) => range.formatRange(utc(p.startsOn), utc(p.endsOn));

const hoursFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const milesFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const hoursText = (h: number) => hoursFormat.format(h);
export const milesText = (m: number) => milesFormat.format(m);

/** An open period can be exported once its last day has passed. */
export const hasEnded = (p: { endsOn: string }, today: string) => p.endsOn < today;

/** Where a period stands, as words and a tone for StateLabel. */
export function periodState(p: PayPeriodSummary, today: string): { text: string; tone: Tone } {
  if (p.status === "exported") return { text: `Exported ${formatShortDay(p.exportedOn!)}`, tone: "ok" };
  if (hasEnded(p, today)) return { text: "Ready to export", tone: "warning" };
  return { text: `Open until ${formatShortDay(p.endsOn)}`, tone: "muted" };
}

export interface StaffTotal {
  staff: PayLine["staff"];
  days: number;
  visits: number;
  sessions: number;
  hours: number;
  miles: number;
  mileageCents: number;
  expensesCents: number;
  late: number;
}

/** The period's lines added up per person, by name. */
export function byStaff(lines: readonly PayLine[]): StaffTotal[] {
  const out = new Map<string, StaffTotal & { dayset: Set<string> }>();
  for (const l of lines) {
    const t = out.get(l.staff.id) ?? { staff: l.staff, days: 0, visits: 0, sessions: 0, hours: 0, miles: 0, mileageCents: 0, expensesCents: 0, late: 0, dayset: new Set<string>() };
    t.dayset.add(l.day);
    if (isSessionLine(l)) t.sessions += l.visits;
    else t.visits += l.visits;
    t.hours += l.hours;
    t.miles += l.miles;
    t.mileageCents += l.mileageCents;
    t.expensesCents += l.expensesCents;
    if (l.late) t.late += 1;
    out.set(l.staff.id, t);
  }
  return [...out.values()]
    .map(({ dayset, ...t }) => ({ ...t, days: dayset.size, hours: Math.round(t.hours * 100) / 100, miles: Math.round(t.miles * 10) / 10 }))
    .sort((a, b) => a.staff.name.localeCompare(b.staff.name));
}
