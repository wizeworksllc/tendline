"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import { ChevronRight } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { useWords } from "./lang";

export interface PlaceRow {
  id: string;
  href: string;
  name: string;
  /** The second column: a center's counties, a partner's kind and city. */
  detail: string;
  /** The person's own individuals there. */
  mine: number;
  assigned: boolean;
}

/**
 * VISIT-18: the person's Regional Centers or community partners. One list at
 * every width, like Individuals: a card per row on a phone, a table from 36rem.
 * start: the kind tabs, when the list has them.
 */
export function PlaceList({ rows, title, search, detail, start }: { rows: PlaceRow[]; title: string; search: string; detail: string; start?: React.ReactNode }) {
  const { t } = useWords();
  const w = t.places;
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => words.every((x) => `${r.name} ${r.detail}`.toLowerCase().includes(x)));
  }, [rows, q]);
  return (
    <>
      <ListToolbar start={start}>
        <SearchInput aria-label={search} placeholder={search} value={q} onValueChange={setQ} className="w-full sm:w-72" />
      </ListToolbar>
      <Card className="card-table @container">
        {shown.length === 0 ? (
          <CardBody>
            <EmptyState size="sm" title={w.noMatch} />
          </CardBody>
        ) : (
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
              {shown.map((r) => (
                <tr key={r.id} className="row-link-host">
                  <th scope="row" className="font-normal @max-xl:pe-10">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={r.href} className="row-link font-semibold">{r.name}</Link>
                      {r.assigned && <Badge variant="soft" color="primary" className="shrink-0">{w.assigned}</Badge>}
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
        )}
      </Card>
    </>
  );
}
