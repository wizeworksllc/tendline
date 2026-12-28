import type { TeamNoteSort } from "@tendline/contracts";
import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-169: what Clinical notes is sorted by. The service has no column of its own; it is in the Sort menu. */
export function noteSorts(t: StaffWords): Record<TeamNoteSort, SortColumn<TeamNoteSort>> {
  const w = t.clinicalNotes;
  return {
    date: { key: "date", label: t.clients.notes.date, holds: "date" },
    client: { key: "client", label: w.note, holds: "text" },
    writer: { key: "writer", label: w.writer, holds: "text" },
    service: { key: "service", label: w.service, holds: "text" },
  };
}
