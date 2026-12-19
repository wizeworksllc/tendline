// The consultant app's own lists (NAV-15, D-91): the schedule, session notes,
// and mileage and expenses of the signed-in person, and what the sidebar says.
import type { ExpenseCategory, FacilitySession, VisitSummary } from "./index.ts";

/** GET /api/v1/me/status: what the consultant app's sidebar shows beside the counts of /me/nav-counts. */
export interface MyStatus {
  /** The visit or session checked into and not out of, and the minutes so far. */
  underWay: { kind: "visit" | "session"; minutes: number } | null;
  /** Session notes the person still owes: not signed yet, or sent back. */
  notes: number;
}

/** The ways to look at the schedule. */
export const SCHEDULE_VIEWS = ["week", "month", "list"] as const;
export type ScheduleView = (typeof SCHEDULE_VIEWS)[number];

/** The tabs of My tasks in the consultant app: still to do, done, and the ones the person gave someone else. */
export const MY_TASK_TABS = ["todo", "done", "made"] as const;
export type MyTaskTab = (typeof MY_TASK_TABS)[number];

/** The most days GET /api/v1/me/schedule gives: six weeks, for a month's grid. */
export const SCHEDULE_MAX_DAYS = 42;

/** GET /api/v1/me/schedule?from&to: the person's own visits and facility sessions, not cancelled, in time order. Days are on the reader's clock. */
export interface MySchedule {
  from: string;
  to: string;
  today: string;
  visits: VisitSummary[];
  sessions: FacilitySession[];
}

/** Where a session note stands for the person who writes it. */
export const NOTE_VIEWS = ["to_finish", "sent_back", "review", "approved"] as const;
export type NoteView = (typeof NOTE_VIEWS)[number];
/** Approved notes go back this far; the older ones are on each individual's record. */
export const NOTES_APPROVED_DAYS = 90;

/** GET /api/v1/me/notes?view: the person's own visits by where the note stands. The oldest owed comes first; approved, the newest. */
export interface MyNotes {
  view: NoteView;
  counts: Record<NoteView, number>;
  items: VisitSummary[];
  today: string;
}

/** One visit or session's mileage and expenses. */
export interface TravelRow {
  id: string;
  kind: "visit" | "session";
  /** The client, or the facility of a session. */
  name: string;
  day: string;
  miles: number;
  /** Null while no mileage rate covers the day. */
  mileageCents: number | null;
  expenses: { id: string; category: ExpenseCategory; amountCents: number; note: string | null; receipt: boolean }[];
}

/** GET /api/v1/me/travel?month=YYYY-MM: the month's mileage and expenses, newest first. */
export interface MyTravel {
  month: string;
  today: string;
  items: TravelRow[];
  totals: { miles: number; mileageCents: number; expensesCents: number };
}
