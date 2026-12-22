// VISIT-20 (D-93): everyone on an individual's team, and everyone the office
// assigned to a facility, reads every submitted individual note there, whoever wrote it.
import type { LocalTime, NoteAnswers, NoteField, VisitStatus } from "./index.ts";

/** One signed note in a list: whose visit, when, and who wrote it. */
export interface TeamNoteRow {
  /** The visit the note is for. Its newest signed note is the one to read. */
  visitId: string;
  /** Null for someone at the reader's facility whom the reader does not work with: only their initials show. */
  client: { id: string; firstName: string; lastName: string } | null;
  /** "A.S." */
  initials: string;
  staff: { id: string; name: string };
  service: string;
  start: LocalTime;
  status: VisitStatus;
}

/** GET /api/v1/me/clients/:id/notes and /me/places/partners/:id/notes, with ?page. Newest visit first. */
export interface TeamNotes {
  items: TeamNoteRow[];
  total: number;
  page: number;
  today: string;
}
export const TEAM_NOTES_PAGE = 25;

/** GET /api/v1/me/team-notes/:visitId: one signed note, to read and not to change. */
export interface TeamNote extends TeamNoteRow {
  today: string;
  /** The note's own template version. */
  fields: NoteField[];
  answers: NoteAnswers;
  signedAt: LocalTime;
}
