// PORTAL-04: where the roster is looking. Each view is its own address and carries its day (`on`), so a shift
// opened from the Month of March goes back to March, and switching views keeps the day. Plain functions, for the
// server pages and the client form alike.
import { PORTAL_SHIFT_VIEWS, type PortalShiftView } from "@tendline/contracts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A day from the address, or undefined when it is not one. */
export const dayParam = (x: string | undefined) => (x && DAY.test(x) ? x : undefined);

/** A view from the address; Week when none. */
export const viewParam = (x: string | undefined): PortalShiftView => PORTAL_SHIFT_VIEWS.find((v) => v === x) ?? "week";

/** Week is the roster itself; the others sit under it. */
const pathOf = (view: PortalShiftView) => (view === "week" ? "/shifts" : `/shifts/${view}`);

export interface Place {
  view: PortalShiftView;
  /** A day in what the view shows; left out of the address when it is today. */
  on: string;
  /** The List view's search. */
  q?: string;
}

/** The address of a view at a day: "/shifts/month?on=2027-03-02". */
export function placeHref({ view, on, q }: Place, today?: string): string {
  const p = new URLSearchParams();
  if (on !== today) p.set("on", on);
  if (view === "list" && q) p.set("q", q);
  return p.size ? `${pathOf(view)}?${p}` : pathOf(view);
}

/** The place as a query for the shift's own pages, so their way back returns to it: "view=month&on=2027-03-02". */
export function placeQuery({ view, on, q }: Place): string {
  const p = new URLSearchParams({ view, on });
  if (view === "list" && q) p.set("q", q);
  return p.toString();
}

/** The place a shift's page, its change page or Add a shift was opened from. */
export function placeOf(q: { view?: string; on?: string; q?: string }, fallback: string): Place {
  return { view: viewParam(q.view), on: dayParam(q.on) ?? fallback, q: q.q?.trim().slice(0, 80) || undefined };
}

const asDate = (day: string) => new Date(`${day}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  const d = asDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** The Monday of a day's week: a roster week runs Monday to Sunday. */
export const mondayOf = (day: string) => addDays(day, -((asDate(day).getUTCDay() + 6) % 7));

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

export function monthEnd(day: string): string {
  const d = asDate(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return iso(d);
}

/** The same day n months on, held to the month's last day (Jan 31 + 1 month is Feb 28). */
export function addMonths(day: string, n: number): string {
  const d = asDate(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = Number(monthEnd(iso(d)).slice(8));
  return `${iso(d).slice(0, 8)}${String(Math.min(Number(day.slice(8)), last)).padStart(2, "0")}`;
}

/** A step of a view: a month, a week or a day. */
export function stepOf(view: PortalShiftView, on: string, n: number): string {
  if (view === "week") return addDays(on, 7 * n);
  if (view === "day") return addDays(on, n);
  return addMonths(on, n);
}

/** Whether the view's period holds today, so "Today" would change nothing. */
export function holdsToday(view: PortalShiftView, on: string, today: string): boolean {
  if (view === "week") return mondayOf(on) === mondayOf(today);
  if (view === "day") return on === today;
  return on.slice(0, 7) === today.slice(0, 7);
}
