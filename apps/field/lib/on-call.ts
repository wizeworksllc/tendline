// CRISIS-01: the on-call roster as the consultant app shows it on the crisis
// line. Pure, so the tests check it without a server.
import type { LocalTime, OnCallShift, OnCallWeek } from "@tendline/contracts";

const stamp = (t: LocalTime) => `${t.day}T${t.time}`;

/** One row of the week's roster: a shift, or a time with nobody on call. */
export type RosterRow = { kind: "shift"; shift: OnCallShift } | { kind: "gap"; start: LocalTime; end: LocalTime };

/** The Monday after `monday` ("2026-12-14" → "2026-12-21"). */
export function nextMonday(monday: string): string {
  return new Date(Date.parse(`${monday}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
}

/**
 * The person's own shifts that have not ended, soonest first, from the weeks given
 * (this week and next, so a shift on Monday is there on Sunday night). A shift that
 * covers nobody (the person left or was deactivated) is not theirs to work.
 */
export function myShifts(weeks: OnCallWeek[], staffId: string): OnCallShift[] {
  const seen = new Set<string>();
  return weeks
    .flatMap((w) => w.shifts)
    .filter((s) => s.staff.id === staffId && !s.past && s.active && !seen.has(s.id) && seen.add(s.id))
    .sort((a, b) => stamp(a.start).localeCompare(stamp(b.start)));
}

/**
 * The rest of this week: the shift on now first, then each shift and each time
 * with nobody on call, in order. Ended shifts drop off: the page is for who to
 * call, not a record. A deactivated person's shift is already a gap in `gaps`.
 */
export function rosterRows(week: OnCallWeek): RosterRow[] {
  const rows: RosterRow[] = [
    ...week.shifts.filter((s) => !s.past && s.active).map((shift): RosterRow => ({ kind: "shift", shift })),
    ...week.gaps.map((g): RosterRow => ({ kind: "gap", start: g.start, end: g.end })),
  ];
  const start = (r: RosterRow) => stamp(r.kind === "shift" ? r.shift.start : r.start);
  return rows.sort((a, b) => start(a).localeCompare(start(b)));
}
