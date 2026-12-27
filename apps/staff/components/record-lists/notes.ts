import type { NoteScope, TeamNoteSort } from "@tendline/contracts";
import { listPageWords, staffWords, type Lang } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

const RECORD = { client: "/individuals", facility: "/community-partners", center: "/regional-centers" } satisfies Record<NoteScope["of"], string>;
/** One note's address, under the record it was opened from: a panel beside that page (D-152). */
export const noteHref = (scope: NoteScope, noteId: string) => `${RECORD[scope.of]}/${scope.id}/notes/${noteId}`;

export function noteColumns(lang: Lang): Record<TeamNoteSort, SortColumn<TeamNoteSort>> {
  const w = listPageWords(lang).record;
  return {
    date: { key: "date", label: w.date, holds: "date" },
    client: { key: "client", label: staffWords(lang).clients.notes.individual, holds: "text" },
    service: { key: "service", label: w.note, holds: "text" },
    writer: { key: "writer", label: w.writer, holds: "text" },
  };
}
