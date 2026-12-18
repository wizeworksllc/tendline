"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldLabel, Input, InputGroup, InputGroupAddon, InputGroupButton, Table } from "@wizeworks/silicaui-react";
import type { MyClientRow } from "@tendline/contracts";
import { ChevronRight, Search, X } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";

/** next: the next visit, day first ("Today, 10:30 AM"); null when none is booked. */
type Row = MyClientRow & { next: string | null };

/**
 * Find a client by name. The typed words stay in the page, never in the address.
 * F13 (D-65): one list at every width, the same compact table as the staff lists. On a phone each row
 * is a card: the name and "No plan" (no crisis plan) on line 1, the place under it, then "Next visit Today, 10:30 AM".
 * From 36rem of list it is a table: Client, Place, Next visit. The whole row opens the client (D-64).
 * The search sits above the card, at the right (ListToolbar, "Search on list pages" in layout.md).
 */
export function ClientList({ clients }: { clients: Row[] }) {
  const { t } = useWords();
  const w = t.clients;
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return clients;
    return clients.filter((c) => words.every((word) => `${c.firstName} ${c.lastName}`.toLowerCase().includes(word)));
  }, [clients, q]);

  return (
    <>
      <ListToolbar>
        <Field className="w-full sm:w-72">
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
      </ListToolbar>
      <Card className="card-table @container">
        {shown.length === 0 ? (
          <CardBody>
            <EmptyState size="sm" title={w.noMatch} />
          </CardBody>
        ) : (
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
              {shown.map((c) => {
                const place = c.facility ?? c.city;
                return (
                  <tr key={c.id} className="row-link-host">
                    <th scope="row" className="font-normal @max-xl:pe-10">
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
        )}
      </Card>
    </>
  );
}
