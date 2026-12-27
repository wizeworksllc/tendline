import type { SortColumn } from "@tendline/ui/list-sort";
import type { PortalWords } from "@tendline/i18n";

/** D-159: what the documents can be sorted by. They start with the ones to sign. */
export const DOCUMENT_SORTS = ["status", "title", "client", "date"] as const; // slop-ok: the columns of this one table
export type DocumentSort = (typeof DOCUMENT_SORTS)[number];
export const DOCUMENT_SORT_START = "status";

export function documentColumns(t: PortalWords): Record<DocumentSort, SortColumn<DocumentSort>> {
  return {
    title: { key: "title", label: t.colDocument, holds: "text" },
    client: { key: "client", label: t.colFor, holds: "text" },
    date: { key: "date", label: t.colDetails, holds: "date" },
    status: { key: "status", label: t.colStatus, holds: "status" },
  };
}
