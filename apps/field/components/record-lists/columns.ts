import { TEAM_NOTE_SORTS, type TeamNoteSort } from "@tendline/contracts";
import { listPageWords, type FieldWords, type Lang } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { RecordScope } from "./data";

/** One note's address: a panel beside whichever page the link is on (D-152). */
export const noteHref = (noteId: string) => `/notes/${noteId}`;

export function noteColumns({ lang, t }: { lang: Lang; t: Pick<FieldWords, "teamNotes"> }): Record<TeamNoteSort, SortColumn<TeamNoteSort>> {
  const w = listPageWords(lang).record;
  return {
    date: { key: "date", label: w.date, holds: "date" },
    client: { key: "client", label: t.teamNotes.individual, holds: "text" },
    service: { key: "service", label: w.note, holds: "text" },
    writer: { key: "writer", label: w.writer, holds: "text" },
  };
}
/** An individual's own page has no column for them. */
export const noteSorts = (of: RecordScope["of"]) => TEAM_NOTE_SORTS.filter((k) => k !== of);
