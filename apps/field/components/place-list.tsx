"use client";

import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { listSort, PLACE_SORTS, sortRows, type PlaceSort } from "@tendline/contracts";
import { IndexList } from "@tendline/ui/index-parts";
import type { IndexFilter } from "@tendline/ui/index-filters";
import { ListSearch, RowShown, useListSearch } from "@tendline/ui/list-rows";
import type { SortColumn } from "@tendline/ui/list-sort";
import { useWords } from "./lang";
import { IndexFilters, IndexViews, ListRows, SortHead } from "./list-parts";
import { usePageAddress } from "./page-behind";
import { PersonAvatar } from "./person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "./row-open";
import { listHref } from "@/lib/index-list";

export interface PlaceRow {
  id: string;
  href: string;
  name: string;
  /** PLAT-12: a facility's photo; null shows the place's initials. */
  photoId: string | null;
  /** The second column: a center's counties, a partner's kind and city. */
  detail: string;
  /** The person's own individuals there. */
  mine: number;
  assigned: boolean;
}

const START: PlaceSort = "name";

/**
 * VISIT-18, D-131, D-159: the person's Regional Centers or community partners. The search bar holds each page's own
 * filters and the Table/Cards segments; the words typed stay in the page. Then the list, a page at a time, and its
 * foot. One list at every width, like Individuals: a card per row on a phone, a table from 36rem, or cards three
 * across with room. Each place shows its photo, or its initials in a rounded square. The whole row or card opens
 * the place (D-64).
 */
export function PlaceList({ rows, path, title, find, detail, filters }: { rows: PlaceRow[]; path: string; title: string; find: "findCenter" | "findPartner"; detail: string; filters: IndexFilter[] }) {
  const { t } = useWords();
  const w = t.places;
  const { params } = usePageAddress();
  const now = Object.fromEntries(new URLSearchParams(params));
  const cards = now.view === "cards";
  const sort = listSort(now.sort, PLACE_SORTS, START);
  const sorted = sortRows(rows, sort, { name: (r) => r.name, detail: (r) => r.detail, mine: (r) => r.mine });
  const columns: Record<PlaceSort, SortColumn<PlaceSort>> = {
    name: { key: "name", label: w.name, holds: "text" },
    detail: { key: "detail", label: detail, holds: "text" },
    mine: { key: "mine", label: w.yours, holds: "number" },
  };
  const on = filters.some((f) => now[f.key]);
  const off = listHref(path, now, { ...Object.fromEntries(filters.map((f) => [f.key, undefined])), page: undefined });
  return (
    <ListSearch>
      <IndexList
        cards={cards}
        toolbar={
          <IndexFilters filters={filters} sorts={{ columns: Object.values(columns), start: START }} find={find}>
            <IndexViews cards={cards} tableHref={listHref(path, now, { view: undefined })} cardsHref={listHref(path, now, { view: "cards" })} />
          </IndexFilters>
        }
      >
        <ListRows rows={sorted.map((r) => ({ id: r.id, text: `${r.name} ${r.detail}` }))} empty={<None off={on ? off : null} />}>
          {cards ? <PlaceCards rows={sorted} title={title} detail={detail} /> : <PlaceTable rows={sorted} title={title} columns={columns} />}
        </ListRows>
      </IndexList>
    </ListSearch>
  );
}

/** off: the list with its filters off, when one is on. */
function None({ off }: { off: string | null }) {
  const { t } = useWords();
  const w = t.places;
  const typed = !!useListSearch()?.words.trim();
  return (
    <Card>
      <CardBody>
        <EmptyState size="sm" title={typed ? w.noMatch : w.noneFiltered} actions={!typed && off ? <Link href={off} className="btn">{w.showAll}</Link> : undefined} />
      </CardBody>
    </Card>
  );
}

function PlaceTable({ rows, title, columns }: { rows: PlaceRow[]; title: string; columns: Record<PlaceSort, SortColumn<PlaceSort>> }) {
  const { t } = useWords();
  const w = t.places;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            <SortHead column={columns.name} start={START} />
            <SortHead column={columns.detail} start={START} />
            <SortHead column={columns.mine} start={START} />
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <RowShown key={r.id} id={r.id}>
              <tr className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="font-normal">
                  <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={r.name} photoId={r.photoId} size="sm" shape="rounded" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={r.href} className="row-link font-semibold">{r.name}</Link>
                      {r.assigned && <Badge variant="soft" color="primary" className="shrink-0">{w.assigned}</Badge>}
                    </span>
                  </span>
                </th>
                <td className={r.detail ? undefined : "text-secondary"}>{r.detail || "—"}</td>
                <td data-label={w.yours} className="whitespace-nowrap tabular-nums">{r.mine}</td>
                <RowOpen />
              </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** D-131: the same facts as a row, one card each: the photo, the name and Assigned, the detail, then the person's own individuals there. */
function PlaceCards({ rows, title, detail }: { rows: PlaceRow[]; title: string; detail: string }) {
  const { t } = useWords();
  const w = t.places;
  return (
    <div className="@container">
      <ul aria-label={title} className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {rows.map((r) => (
          <RowShown key={r.id} id={r.id}>
            <li className="flex">
              <Card className="row-link-host w-full">
                <CardBody className="gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={r.name} photoId={r.photoId} size="lg" shape="rounded" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={r.href} className="row-link min-w-0 truncate font-semibold">{r.name}</Link>
                        {r.assigned && <Badge variant="soft" color="primary" className="shrink-0">{w.assigned}</Badge>}
                      </div>
                      <div className="truncate text-sm text-secondary" title={r.detail || undefined}>
                        <span className="sr-only">{`${detail}: `}</span>
                        {r.detail || "—"}
                      </div>
                    </div>
                  </div>
                  <dl className="mt-auto flex justify-between gap-3 border-t border-base-300 pt-3 text-sm">
                    <dt className="text-secondary">{w.yours}</dt>
                    <dd className="tabular-nums">{r.mine}</dd>
                  </dl>
                </CardBody>
              </Card>
            </li>
          </RowShown>
        ))}
      </ul>
    </div>
  );
}
