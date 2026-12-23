"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import { ChevronRight } from "@tendline/ui/icons";
import { LIST_PAGE_SIZE, pageOf } from "@/lib/index-list";
import { IndexFilters, type IndexFilter } from "./index-filters";
import { useWords } from "./lang";
import { Pager } from "./pager";
import { PersonAvatar } from "./person-avatar";
import { IndexList } from "./index-parts";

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

/**
 * VISIT-18, D-131: the person's Regional Centers or community partners. The row of filters (each page's own,
 * in the address), the search, whose words stay in the page, and the Table/Cards switch; then the list and its
 * pager. One list at every width, like Individuals: a card per row on a phone, a table from 36rem, or cards
 * three across with room. Each place shows its photo, or its initials in a rounded square. The whole row or
 * card opens the place (D-64).
 */
export function PlaceList({
  rows,
  path,
  title,
  filtersTitle,
  search,
  detail,
  filters,
  cards,
  clearHref,
  view,
}: {
  rows: PlaceRow[];
  path: string;
  title: string;
  filtersTitle: string;
  search: string;
  detail: string;
  filters: IndexFilter[];
  cards: boolean;
  /** The list with its filters off, when one is on. */
  clearHref: string | null;
  view: React.ReactNode;
}) {
  const { t } = useWords();
  const w = t.places;
  const [q, setQ] = useState("");
  const params = useSearchParams();
  const found = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => words.every((x) => `${r.name} ${r.detail}`.toLowerCase().includes(x)));
  }, [rows, q]);
  const { page, rows: shown } = pageOf(found, params.get("page"));
  return (
    <IndexList cards={cards}
      toolbar={
        <IndexFilters path={path} title={filtersTitle} filters={filters}>
          <SearchInput aria-label={search} placeholder={search} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
          {view}
        </IndexFilters>
      }
    >
      {shown.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              size="sm"
              title={q ? w.noMatch : w.noneFiltered}
              actions={!q && clearHref ? <Link href={clearHref} className="btn">{t.index.clear}</Link> : undefined}
            />
          </CardBody>
        </Card>
      ) : cards ? (
        <PlaceCards rows={shown} title={title} detail={detail} />
      ) : (
        <PlaceTable rows={shown} title={title} detail={detail} />
      )}
      <Pager page={page} pageSize={LIST_PAGE_SIZE} total={found.length} />
    </IndexList>
  );
}

function PlaceTable({ rows, title, detail }: { rows: PlaceRow[]; title: string; detail: string }) {
  const { t } = useWords();
  const w = t.places;
  return (
    <Card className="card-table @container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            <th scope="col">{w.name}</th>
            <th scope="col">{detail}</th>
            <th scope="col">{w.yours}</th>
            <th scope="col" className="w-px"><span className="sr-only">{title}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="row-link-host">
              <th scope="row" className="font-normal @max-xl:pe-10">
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
              <td aria-hidden className="w-px @max-xl:absolute @max-xl:top-1/2 @max-xl:right-4 @max-xl:-translate-y-1/2 @max-xl:p-0">
                <ChevronRight className="size-4 text-secondary" />
              </td>
            </tr>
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
          <li key={r.id} className="flex">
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
        ))}
      </ul>
    </div>
  );
}
