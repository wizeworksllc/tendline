import { Card, EmptyState } from "@wizeworks/silicaui-react";
import { listPageWords } from "@tendline/i18n";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { IndexFilters, ListRows } from "@/components/list-parts";
import { ONE_PAGE } from "@/components/record-lists/record-lists";
import { getWords } from "@/lib/lang";

/**
 * D-161: a list the record's tab loads whole: its rows a page at a time, with the search bar once it has more than a page.
 * rows: the ids in the order shown, each with the words the search reads; the table puts each row in a `RowShown`.
 * total: the rows before any filter, so a filter in use never takes the bar away.
 */
export async function HeldList({
  rows,
  total = rows.length,
  find,
  filters = [],
  columns,
  start,
  noMatch,
  children,
}: {
  rows: { id: string; text: string }[];
  total?: number;
  find: "find" | "findNote" | "findTitle";
  filters?: IndexFilter[];
  columns: SortColumn[];
  start: string;
  /** What it says when no row has the words typed. */
  noMatch: string;
  children: React.ReactNode;
}) {
  const { lang } = await getWords();
  return (
    <ListSearch>
      <IndexList toolbar={total > ONE_PAGE ? <IndexFilters filters={filters} find={find} sorts={{ columns, start }} /> : undefined}>
        <div className="@container flex min-w-0 flex-col max-sm:gap-3">
          <ListRows
            rows={rows}
            empty={
              <Card>
                <EmptyState size="sm" title={noMatch} description={listPageWords(lang).record.noMatchText} />
              </Card>
            }
          >
            {children}
          </ListRows>
        </div>
      </IndexList>
    </ListSearch>
  );
}
