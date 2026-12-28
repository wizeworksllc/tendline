// VISIT-20 (D-93): everyone on an individual's team, and everyone the office
// assigned to a facility, reads every submitted clinical note there, whoever wrote it.
// A note may have no visit (D-128), so each is found by its own ID.
import type { LocalTime, NoteAddendum, NoteAnswers, NoteField, VisitStatus } from "./index.ts";
import type { MyNoteFilter } from "./my-work.ts";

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
  /** The start of its longest written answer; null when nothing is written out, and for someone shown by initials. */
  words: string | null;
}

/** D-161: what the submitted notes of a record are sorted by. */
export const TEAM_NOTE_SORTS = ["date", "client", "service", "writer"] as const;
export type TeamNoteSort = (typeof TEAM_NOTE_SORTS)[number];
export const TEAM_NOTE_SORT_START = "-date";
/** who: "mine" keeps one individual's notes to the reader's own. */
export const TEAM_NOTE_QUERY = ["who", "sort", "size", "page"] as const;
export type TeamNoteQuery = Partial<Record<(typeof TEAM_NOTE_QUERY)[number], string>>;
/** Whose notes: one individual's, or those about the people of a community partner or a Regional Center now. */
export const NOTE_SCOPES = ["client", "facility", "center"] as const;
export type NoteScope = { of: (typeof NOTE_SCOPES)[number]; id: string };
/** POST /api/v1/me/team-notes/search: the same list by the words typed: a name, a UCI, the writer, the service. In the body, never a URL. */
export type TeamNoteSearch = TeamNoteQuery & NoteScope & { q: string };

/** GET /api/v1/me/clients/:id/notes, /me/places/partners/:id/notes and /me/places/centers/:id/notes, with ?sort, ?size and ?page. Newest first. One individual's take ?who=mine too. */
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
  /** The template it is written on. */
  template: { name: string; version: number };
  /** How many submitted notes there are about the individual; 0 for someone shown by initials. */
  about: number;
  /** The note's own template version. */
  fields: NoteField[];
  answers: NoteAnswers;
  submittedAt: LocalTime;
  /** VISIT-25: oldest first. */
  addenda: NoteAddendum[];
  /** The reader wrote it, so they may add an addendum. */
  mine: boolean;
}

/** D-169: Clinical notes in the office: every submitted note the reader may read, and their own drafts. */
export interface OfficeNoteRow extends TeamNoteRow {
  state: "draft" | "submitted";
}
export const OFFICE_NOTE_QUERY = ["status", "who", "sort", "size", "page"] as const;
export type OfficeNoteQuery = Partial<Record<(typeof OFFICE_NOTE_QUERY)[number], string>>;
/** GET /api/v1/notes, and POST /api/v1/notes/search by the words typed: a name, a UCI, the writer, the service or what a note says. */
export interface OfficeNotes {
  items: OfficeNoteRow[];
  counts: Record<MyNoteFilter, number>;
  total: number;
  page: number;
  today: string;
}
export type OfficeNoteSearch = OfficeNoteQuery & { q: string };

/** GET /api/v1/me/notes/options: what Add note starts from in the office. The individuals are those whose team the reader is on (VISIT-24). */
export interface NoteOptions {
  clients: { id: string; firstName: string; lastName: string }[];
  templates: { id: string; name: string }[];
  /** The reader's own visits with these individuals that have no note yet, the newest first. */
  visits: { id: string; clientId: string; service: string; start: LocalTime }[];
}
