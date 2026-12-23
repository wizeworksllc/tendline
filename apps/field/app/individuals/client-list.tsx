"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldLabel, Input, InputGroup, InputGroupAddon, InputGroupButton, Table } from "@wizeworks/silicaui-react";
import type { MyClientRow } from "@tendline/contracts";
import { ChevronRight, Search, X } from "@tendline/ui/icons";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { Pager } from "@/components/pager";
import { PersonAvatar } from "@/components/person-avatar";
import { clientName } from "@/lib/format";
import { LIST_PAGE_SIZE, pageOf } from "@/lib/index-list";
import { ClientCards } from "./client-cards";
import { IndexList } from "@/components/index-parts";

/** next: the next visit, day first ("Today, 10:30 AM"); null when none is booked. */
export type ClientListRow = MyClientRow & { next: string | null };

type Choice = { value: string; label: string; count: number };

/**
 * VISIT-15, D-131: the row of filters, the list and its pager. Show first (No crisis plan, No visit booked),
 * then sort in the Filters panel, then the search box, whose words stay in the page and never reach the
 * address, and the Table/Cards switch. An individual shows by initials only, as "Adrian S." with "AS" beside it:
 * the consultant's lists get no client photo.
 * F13 (D-65): the same compact table as the staff lists. On a phone each row is a card: the name and "No plan"
 * (no crisis plan) on line 1, the place under it, then "Next visit Today, 10:30 AM". From 36rem of list it is a
 * table: Individual, Place, Next visit. The whole row or card opens the individual (D-64).
 */
export function ClientList({ clients, shows, cards, clearHref, view }: { clients: ClientListRow[]; shows: Choice[]; cards: boolean; clearHref: string | null; view: React.ReactNode }) {
  const { t } = useWords();
  const w = t.clients;
  const [q, setQ] = useState("");
  const params = useSearchParams();
  const found = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return clients;
    return clients.filter((c) => words.every((word) => `${c.firstName} ${c.lastName}`.toLowerCase().includes(word)));
  }, [clients, q]);
  const { page, rows } = pageOf(found, params.get("page"));

  return (
    <IndexList cards={cards}
      toolbar={
        <IndexFilters
          path="/individuals"
          title={w.filtersTitle}
          filters={[
            { key: "show", label: w.show, place: "row", options: shows },
            { key: "sort", label: w.sort, place: "panel", counts: false, options: [{ value: "", label: w.byName }, { value: "next", label: w.byNext }] },
          ]}
        >
          <Field className="min-w-0 flex-1 sm:w-72 sm:flex-none">
            <FieldLabel className="sr-only">{w.search}</FieldLabel>
            <InputGroup className="w-full">
              <InputGroupAddon placement="start">
                <Search aria-hidden className="size-4" />
              </InputGroupAddon>
              <FieldControl
                // The browser's own × is hidden: the clear button below says its name in the reader's language.
                render={<Input type="search" className={`input-affix-start w-full [&::-webkit-search-cancel-button]:appearance-none ${q ? "input-affix-end" : ""}`} />}
                value={q}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
                placeholder={w.search}
                autoComplete="off"
                enterKeyHint="search"
              />
              {q && (
                <InputGroupAddon placement="end">
                  <InputGroupButton aria-label={w.clear} onClick={() => setQ("")}>
                    <X aria-hidden className="size-4" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </Field>
          {view}
        </IndexFilters>
      }
    >
      {rows.length === 0 ? (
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
        <ClientCards clients={rows} />
      ) : (
        <ClientsTable clients={rows} />
      )}
      <Pager page={page} pageSize={LIST_PAGE_SIZE} total={found.length} />
    </IndexList>
  );
}

function ClientsTable({ clients }: { clients: ClientListRow[] }) {
  const { t } = useWords();
  const w = t.clients;
  return (
    <Card className="card-table @container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <th scope="col">{w.client}</th>
            <th scope="col" className="hidden @xl:table-cell">{w.place}</th>
            <th scope="col">{w.next}</th>
            <th scope="col" className="w-px">
              <span className="sr-only">{w.title}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => {
            const place = c.facility ?? c.city;
            return (
              <tr key={c.id} className="row-link-host">
                <th scope="row" className="font-normal @max-xl:pe-10">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={clientName(c)} size="sm" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={`/individuals/${c.id}`} className="row-link font-semibold">
                          {clientName(c)}
                        </Link>
                        {/* Brandon 2026-12-14: flag the gap, not the normal case. The same badge as the Crisis page. */}
                        {!c.plan && (
                          <Badge variant="soft" color="warning" className="shrink-0">
                            {w.noPlanBadge}
                          </Badge>
                        )}
                      </div>
                      {/* On a phone the place joins the name's cell; from 36rem it has its own column. */}
                      {place && <div className="text-sm text-secondary @xl:hidden">{place}</div>}
                    </div>
                  </div>
                </th>
                <td className="hidden @xl:table-cell">{place ?? <span className="text-secondary">—</span>}</td>
                {/* A bare day and time needs its label on a phone (layout.md: Lists on a phone). */}
                <td data-label={c.next ? w.next : undefined} className="whitespace-nowrap @max-xl:text-sm">
                  {c.next ?? <span className="text-secondary">{w.noNext}</span>}
                </td>
                <td aria-hidden className="w-px @max-xl:absolute @max-xl:top-1/2 @max-xl:right-4 @max-xl:-translate-y-1/2 @max-xl:p-0">
                  <ChevronRight className="size-4 text-secondary" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
