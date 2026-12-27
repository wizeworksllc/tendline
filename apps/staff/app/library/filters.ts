import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

export const CONTENT_SORTS = ["title", "status", "published"] as const; // slop-ok: the columns of this one table
export type ContentSort = (typeof CONTENT_SORTS)[number];
export const CONTENT_SORT_START = "-published";

/** D-159: what the news and library can be sorted by. */
export function contentColumns(t: StaffWords): Record<ContentSort, SortColumn<ContentSort>> {
  const w = t.office.library;
  return {
    title: { key: "title", label: w.itemTitle, holds: "text" },
    status: { key: "status", label: w.status, holds: "status" },
    published: { key: "published", label: w.published, holds: "date" },
  };
}
