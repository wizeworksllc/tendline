import type { MyNoteSort } from "@tendline/contracts";
import type { FieldWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-159: what a person's notes can be sorted by, for the table's column names and a phone's Sort. */
export const noteColumns = ({ notes: w }: Pick<FieldWords, "notes">): Record<MyNoteSort, SortColumn<MyNoteSort>> => ({
  name: { key: "name", label: w.individual, holds: "text" },
  date: { key: "date", label: w.when, holds: "date" },
  service: { key: "service", label: w.service, holds: "text" },
  state: { key: "state", label: w.state, holds: "status" },
});
