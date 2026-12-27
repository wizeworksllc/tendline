// The Time page's own rules (TIME-01, D-101, D-159): its addresses, and its rows.
import { listSort, sortRows, type TimeEntry, type WeekVisit } from "@tendline/contracts";

/** The page's address: the week, any day in it; none is this week. */
export const timeHref = (week?: string | null) => `/time${inWeek(week)}`;
const inWeek = (week?: string | null) => (week ? `?${new URLSearchParams({ week })}` : "");

/** D-152: one entry of other work, in the side panel, and its form, in a modal; with no entry, a new one. `week` finds it. */
export const entryHref = (id: string, week?: string | null) => `/time/${id}${inWeek(week)}`;
export const entryFormHref = (id: string | null, week?: string | null) => `/time/${id ? `${id}/edit` : "new"}${inWeek(week)}`;

export type HourRow<v = WeekVisit, e = TimeEntry> = { kind: "visit"; x: v } | { kind: "entry"; x: e };

/** D-159: ?show= on Hours: all of them, the visits' or the other work's. */
export const HOUR_SHOWS = ["all", "visits", "other"] as const; // slop-ok: the columns of this one table
export type HourShow = (typeof HOUR_SHOWS)[number];
export const HOUR_SORTS = ["work", "day", "status", "hours"] as const; // slop-ok: the columns of this one table
export type HourSort = (typeof HOUR_SORTS)[number];
/** The newest day first. */
export const HOUR_START = "-day";

type V = Pick<WeekVisit, "day" | "start" | "minutes">;
type E = Pick<TimeEntry, "day" | "start" | "minutes" | "status">;
/** The week's visits and other work in one list. nameOf: what the Work column says. */
export function hourRows<v extends V, e extends E>(visits: v[], entries: e[], show: HourShow, sort: string | undefined, nameOf: (row: HourRow<v, e>) => string): HourRow<v, e>[] {
  const rows: HourRow<v, e>[] = [
    ...(show === "other" ? [] : visits.map((x) => ({ kind: "visit" as const, x }))),
    ...(show === "visits" ? [] : entries.map((x) => ({ kind: "entry" as const, x }))),
  ];
  // What was sent back is the person's to fix, so it is first.
  const order = { sent_back: 0, submitted: 1, approved: 2 };
  return sortRows(rows, listSort(sort, HOUR_SORTS, HOUR_START), {
    work: nameOf,
    day: (r) => `${r.x.day}T${r.x.start}`,
    status: (r) => (r.kind === "visit" ? 3 : order[r.x.status]),
    hours: (r) => r.x.minutes,
  });
}
