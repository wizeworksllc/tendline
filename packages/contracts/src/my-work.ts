// The consultant app's own lists (NAV-15, D-91): the schedule, session notes,
// and mileage and expenses of the signed-in person, and what the sidebar says.
import type { ApprovalEntry, ExpenseCategory, FacilitySession, LocalTime, PrivatePayService, VisitSummary } from "./index.ts";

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

/**
 * The tabs of Session notes (VISIT-19, D-99): every note the person owes in one
 * list, the signed ones waiting for review, and the approved ones.
 */
export const NOTE_VIEWS = ["todo", "review", "approved"] as const;
export type NoteView = (typeof NOTE_VIEWS)[number];
/** The groups of the lists, in the order they show: To do runs sent back, late, then to finish. */
export const NOTE_GROUPS = ["sent_back", "late", "to_finish", "review", "approved"] as const;
export type NoteGroup = (typeof NOTE_GROUPS)[number];
/** The groups of notes the person still owes: To do, and the sidebar's count. */
export const NOTE_OWED_GROUPS = ["sent_back", "late", "to_finish"] as const satisfies readonly NoteGroup[];
/** Approved notes go back this far; the older ones are on each individual's record. */
export const NOTES_APPROVED_DAYS = 90;

/** One visit on Session notes, with what the list says about its note. */
export interface MyNoteRow {
  visit: VisitSummary;
  group: NoteGroup;
  /** The required answers given, of those the note needs; null before the service has a template. Owed notes only. */
  answered: { done: number; of: number } | null;
  /** When an unsigned note is overdue: check-out plus the agency's hours (D-42). Null once signed. */
  dueAt: LocalTime | null;
  /** APPR-02: the latest send-back, while the note is sent back. */
  sentBack: ApprovalEntry | null;
  /** When the person signed the newest version; null until then. */
  signedAt: LocalTime | null;
  /** When it was approved, by a person or automatically; the visit's approvedBy names the person. */
  approvedAt: LocalTime | null;
}

/** GET /api/v1/me/notes?view&client: the person's own visits by where the note stands. Owed notes come oldest first in their groups; approved, the newest. */
export interface MyNotes {
  view: NoteView;
  /** How many in each group, whichever tab is open. */
  counts: Record<NoteGroup, number>;
  items: MyNoteRow[];
  today: string;
  /** Who reviews the person's notes: their supervisor, when they have one. */
  reviewer: { id: string; name: string } | null;
  /** Approved: the individuals the approved notes are about, to narrow the list by one (`client`). */
  clients: { id: string; firstName: string; lastName: string }[];
  client: string | null;
}

/** One visit or session's mileage and expenses. */
export interface TravelRow {
  id: string;
  kind: "visit" | "session";
  /** The client, or the facility of a session. */
  name: string;
  /** D-101: a visit's service, as the agency names it; null for a session. */
  serviceName: string | null;
  /** D-101: a session's service; null for a visit. */
  sessionService: PrivatePayService | null;
  day: string;
  miles: number;
  /** Null while no mileage rate covers the day. */
  mileageCents: number | null;
  expenses: { id: string; category: ExpenseCategory; amountCents: number; note: string | null; receipt: boolean }[];
  /** EXP-02 (D-103): miles changed from the worked-out distance, with the reason, and whether the visit's review still has to check it. */
  edit?: { workedOutMiles: number | null; reason: string | null; toCheck: boolean } | null;
}

/** GET /api/v1/me/travel?month=YYYY-MM: the month's mileage and expenses, newest first. */
export interface MyTravel {
  month: string;
  today: string;
  items: TravelRow[];
  totals: { miles: number; mileageCents: number; expensesCents: number };
  /** D-101: what a mile pays today, in thousandths of a dollar. Null while no rate is set. */
  rateMills: number | null;
}
