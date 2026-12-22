// VISIT-20 (D-93): everyone on an individual's team, and everyone the office
// assigned to a facility, reads every submitted individual note there, whoever wrote it.
// A note may have no visit (D-128), so each is found by its own ID.
import type { LocalTime, NoteAddendum, NoteAnswers, NoteField, VisitStatus } from "./index.ts";

/** One submitted note in a list: about whom, when, and who wrote it. */
export interface TeamNoteRow {
  noteId: string;
  /** The visit the note is for; null for a note with no visit (D-128). */
  visitId: string | null;
  /** Null for someone at the reader's facility whom the reader does not work with: only their initials show. */
  client: { id: string; firstName: string; lastName: string } | null;
  /** "A.S." */
  initials: string;
  /** Who wrote it. */
  staff: { id: string; name: string };
  /** The visit's service, or the template's name for a note with no visit. */
  service: string;
  /** When the visit started, or when the note was submitted for one with no visit. */
  start: LocalTime;
  /** The visit's status; null for a note with no visit. */
  status: VisitStatus | null;
}

/** GET /api/v1/me/clients/:id/notes and /me/places/partners/:id/notes, with ?page. Newest first. */
export interface TeamNotes {
  items: TeamNoteRow[];
  total: number;
  page: number;
  today: string;
  /** VISIT-24: the templates the reader may start a note on, about this individual. Empty when they may not write one. */
  templates: { id: string; name: string }[];
}
export const TEAM_NOTES_PAGE = 25;

/** GET /api/v1/me/team-notes/:noteId: one submitted note, to read and not to change, with its addenda. */
export interface TeamNote extends TeamNoteRow {
  today: string;
  /** The note's own template version. */
  fields: NoteField[];
  answers: NoteAnswers;
  submittedAt: LocalTime;
  /** VISIT-25: oldest first. */
  addenda: NoteAddendum[];
  /** The reader wrote it, so they may add an addendum. */
  mine: boolean;
}
