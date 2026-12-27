"use client";

import Link from "next/link";
import { Badge, Card, Table } from "@wizeworks/silicaui-react";
import { listSort, MY_LIBRARY_KINDS, sortRows, type ContentRow, type MyLibraryKind } from "@tendline/contracts";
import { indexToolbar, listPageWords } from "@tendline/i18n";
import { IndexFilters } from "@tendline/ui/index-filters";
import { IndexList } from "@tendline/ui/index-parts";
import { SortHead } from "@tendline/ui/list-page";
import { ListRows, ListSearch, RowShown } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { useWords } from "@/components/lang";
import { NoneFound } from "@/components/none-found";
import { usePageAddress } from "@/components/page-behind";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { KindIcon, MarkBadge, rowMark } from "./marks";
import { pinnedFirst } from "./order";

const SORTS = ["title", "kind", "sent", "state"] as const; // slop-ok: the columns of this one table
/** The newest first, under what is pinned. */
const START = "-sent";
/** What asks something of the reader first. */
const ASKS = { warning: 0, primary: 1, success: 2, neutral: 3 };

/**
 * CONTENT-02, CONTENT-05, D-131, D-159: News and library in one list: the search bar (Kind of item starts on Everything,
 * kept as `?kind=`), then the rows. A change moves the address in place and the rows are filtered, sorted and paged
 * here, so the copy kept on the phone (sw.js) still does it with no signal. The typed words stay in the page, never in
 * the address.
 */
export function Shelves({ items }: { items: ContentRow[] }) {
  const { lang, t, terms, f } = useWords();
  const w = t.library;
  const lw = listPageWords(lang);
  const { params: now } = usePageAddress();
  const at = { path: "/library", params: new URLSearchParams(now), navigate: (href: string) => window.history.replaceState(null, "", href) };
  const kind: MyLibraryKind = MY_LIBRARY_KINDS.find((x) => x === at.params.get("kind")) ?? "all";
  const count = (x: MyLibraryKind) => (x === "all" ? items.length : items.filter((i) => i.kind === x).length);
  const sort = listSort(at.params.get("sort"), SORTS, START);
  const columns = {
    title: { key: "title", label: w.item, holds: "text" },
    kind: { key: "kind", label: w.kind, holds: "text" },
    sent: { key: "sent", label: w.sent, holds: "date" },
    state: { key: "state", label: w.state, holds: "status" },
  } satisfies Record<(typeof SORTS)[number], SortColumn>;
  const sorted = sortRows(kind === "all" ? items : items.filter((x) => x.kind === kind), sort, {
    title: (x) => x.title,
    kind: (x) => terms.contentKind[x.kind],
    sent: (x) => x.publishAt && `${x.publishAt.day}T${x.publishAt.time}`,
    state: (x) => ASKS[rowMark(x, w)?.color ?? "neutral"],
  });
  // F21: pinned items stay on top in the order the list starts with.
  const rows = sort.key === "sent" && sort.down ? pinnedFirst(sorted) : sorted;
  const head = (c: SortColumn) => <SortHead column={c} now={sort} start={START} at={at} />;
  return (
    <ListSearch>
      <IndexList
        toolbar={
          <IndexFilters
            {...at}
            words={lw}
            exportWord={indexToolbar[lang].exportList}
            find="findTitle"
            filters={[{ key: "kind", label: w.kind, icon: "kind", start: "all", options: MY_LIBRARY_KINDS.map((x) => ({ value: x, label: terms.contentView[x], count: count(x) })) }]}
            sorts={{ columns: Object.values(columns), start: START }}
          />
        }
      >
        <ListRows
          rows={rows.map((x) => ({ id: x.id, text: x.title }))}
          empty={<NoneFound title={kind !== "all" && !rows.length ? (kind === "announcement" ? w.noAnnouncements : w.noArticles) : t.index.noMatch} text={t.index.noMatchText} />}
          at={at}
          turn={(href) => window.history.pushState(null, "", href)}
          words={lw.list}
        >
          <Card>
            <Table size="sm" stack="xl">
              <thead>
                <tr>
                  {head(columns.title)}
                  {head(columns.kind)}
                  {head(columns.sent)}
                  {head(columns.state)}
                  <RowOpenHead label={t.index.open} />
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => {
                  const mark = rowMark(x, w);
                  return (
                    <RowShown key={x.id} id={x.id}>
                      <tr className={`row-link-host ${ROW_ROOM}`}>
                        <th scope="row" className="font-normal @max-xl:basis-full">
                          <span className="flex items-start gap-3">
                            <KindIcon kind={x.kind} />
                            <Link href={`/library/${x.id}`} className={`row-link min-w-0 ${x.unread || x.updated ? "font-semibold" : "font-medium"}`}>{x.title}</Link>
                          </span>
                        </th>
                        <td data-label={w.kind} className="whitespace-nowrap @max-xl:hidden">{terms.contentKind[x.kind]}</td>
                        <td className="whitespace-nowrap">
                          <span className="flex flex-col @max-xl:flex-row @max-xl:gap-2">
                            <span>{x.publishAt ? f.shortDay(x.publishAt.day) : ""}</span>
                            {x.endsOn && <span className="text-sm text-secondary">{w.until(f.shortDay(x.endsOn))}</span>}
                          </span>
                        </td>
                        <td className={mark || x.pinned ? "" : "@max-xl:hidden"}>
                          <span className="flex flex-wrap items-center gap-1.5">
                            <MarkBadge mark={mark} />
                            {x.pinned && <Badge color="neutral" variant="soft" className="mt-1">{w.pinned}</Badge>}
                          </span>
                        </td>
                        <RowOpen />
                      </tr>
                    </RowShown>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </ListRows>
      </IndexList>
    </ListSearch>
  );
}
