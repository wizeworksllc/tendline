// The Time page's own rules (TIME-01, D-101): its addresses, and the days
// its hours go under.
import type { TimeEntry, WeekVisit } from "@tendline/contracts";

/** The page's address: the week, any day in it; none is this week. */
export const timeHref = (week?: string | null) => `/time${inWeek(week)}`;
const inWeek = (week?: string | null) => (week ? `?${new URLSearchParams({ week })}` : "");

/** D-152: one entry of other work, in the side panel, and its form, in a modal; with no entry, a new one. `week` finds it. */
export const entryHref = (id: string, week?: string | null) => `/time/${id}${inWeek(week)}`;
export const entryFormHref = (id: string | null, week?: string | null) => `/time/${id ? `${id}/edit` : "new"}${inWeek(week)}`;

type V = Pick<WeekVisit, "day" | "start" | "minutes">;
type E = Pick<TimeEntry, "day" | "start" | "minutes" | "status">;
export type HourRow<v extends V = WeekVisit, e extends E = TimeEntry> = { kind: "visit"; x: v } | { kind: "entry"; x: e };

/** Minutes that count: time sent back counts once it is fixed. */
export const countedMinutes = (r: HourRow<V, E>) => (r.kind === "entry" && r.x.status === "sent_back" ? 0 : r.x.minutes);

/** The week's visits and other work by day, the latest day first, each day in time order. */
export function groupHours<v extends V, e extends E>(visits: v[], entries: e[]): { day: string; minutes: number; rows: HourRow<v, e>[] }[] {
  const rows: HourRow<v, e>[] = [...visits.map((x) => ({ kind: "visit" as const, x })), ...entries.map((x) => ({ kind: "entry" as const, x }))];
  const days = [...new Set(rows.map((r) => r.x.day))].sort().reverse();
  return days.map((day) => {
    const mine = rows.filter((r) => r.x.day === day).sort((p, q) => (p.x.start < q.x.start ? -1 : p.x.start > q.x.start ? 1 : 0));
    return { day, minutes: mine.reduce((n, r) => n + countedMinutes(r), 0), rows: mine };
  });
}
