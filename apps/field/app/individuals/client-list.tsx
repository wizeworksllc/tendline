"use client";

import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, Progress, Table } from "@wizeworks/silicaui-react";
import type { MyClientRow } from "@tendline/contracts";
import { RowShown, useListSearch } from "@tendline/ui/list-rows";
import { useWords } from "@/components/lang";
import { ListRows, SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { CLIENT_START, clientColumns } from "@/lib/client-list";
import { clientName } from "@/lib/format";
import { unitsText } from "@/lib/individual";
import { ClientCards } from "./client-cards";

/** next: the next visit, its day first ("Today", then "10:30 AM"); null when none is booked. */
export type ClientListRow = MyClientRow & { next: { day: string; time: string } | null };

/**
 * VISIT-15, D-131, D-159: the list, a page at a time. The words typed in the bar find people by name, service or
 * place; they stay in the page and never reach the address. An individual shows by initials only, as "Adrian S."
 * with "AS" beside it: the consultant's lists get no client photo. On a phone each row is the name, the next visit
 * under it and "No plan" at the end. The whole row or card opens the individual (D-64).
 */
export function ClientList({ clients, cards, clearHref }: { clients: ClientListRow[]; cards: boolean; clearHref: string | null }) {
  const { t } = useWords();
  const w = t.clients;
  const typed = !!useListSearch()?.words.trim();
  return (
    <ListRows
      rows={clients.map((c) => ({ id: c.id, text: [c.firstName, c.lastName, c.service?.name, c.facility, c.city].filter(Boolean).join(" ") }))}
      empty={
        <Card>
          <CardBody>
            <EmptyState size="sm" title={typed ? w.noMatch : w.noneFiltered} actions={!typed && clearHref ? <Link href={clearHref} className="btn">{w.showAll}</Link> : undefined} />
          </CardBody>
        </Card>
      }
    >
      {cards ? <ClientCards clients={clients} /> : <ClientsTable clients={clients} />}
    </ListRows>
  );
}

/** Brandon 2026-12-14: flag the gap, not the normal case. The same badge as the Crisis page. */
export function NoPlan() {
  const { t } = useWords();
  return <Badge variant="soft" color="warning" className="shrink-0">{t.clients.noPlanBadge}</Badge>;
}

/** AUTH-03: "34 of 48 hours" and its bar: what is left on the authorization that ends first. */
export function HoursLeft({ service }: { service: MyClientRow["service"] }) {
  const { t, f } = useWords();
  const w = t.clients;
  if (!service) return <span className="text-secondary">{w.noAuth}</span>;
  const words = w.unitsLeft(unitsText(service, f));
  // D-177: units for each month are this month's.
  const text = service.unitsPeriod === "month" ? w.thisMonth(words) : words;
  return (
    <span className="flex w-32 flex-col gap-1.5">
      <span className="whitespace-nowrap tabular-nums">{text}</span>
      <Progress color="primary" size="sm" value={service.left} max={service.authorized} aria-label={`${w.units.hours}: ${text}`} />
    </span>
  );
}

function ClientsTable({ clients }: { clients: ClientListRow[] }) {
  const { t } = useWords();
  const w = t.clients;
  const col = clientColumns(t);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <SortHead column={col.name} start={CLIENT_START} />
            <SortHead column={col.next} start={CLIENT_START} />
            <SortHead column={col.left} start={CLIENT_START} />
            <SortHead column={col.bcba} start={CLIENT_START} className="hidden @4xl:table-cell" />
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => (
            <RowShown key={c.id} id={c.id}>
              <tr className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="font-normal">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={clientName(c)} size="sm" label={false} className="flex-none" />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <Link href={`/individuals/${c.id}`} className="row-link min-w-0 truncate font-semibold">{clientName(c)}</Link>
                        {!c.plan && <span className="@max-xl:hidden"><NoPlan /></span>}
                      </div>
                      {c.service && <div className="truncate text-sm text-secondary @max-xl:hidden">{c.service.name}</div>}
                      <div className="truncate text-sm text-secondary @xl:hidden">{c.next ? `${c.next.day}, ${c.next.time}` : w.noNext}</div>
                    </div>
                    {!c.plan && <span className="@xl:hidden"><NoPlan /></span>}
                  </div>
                </th>
                <td className="whitespace-nowrap @max-xl:hidden">
                  <div className="flex flex-col">
                    <span className={c.next ? "font-semibold" : "text-secondary"}>{c.next?.day ?? w.noneBooked}</span>
                    {c.next && <span className="text-sm text-secondary">{c.next.time}</span>}
                  </div>
                </td>
                <td className="@max-xl:hidden"><HoursLeft service={c.service} /></td>
                <td className="hidden whitespace-nowrap @4xl:table-cell">{c.bcba ?? <span className="text-secondary">{w.noBcba}</span>}</td>
                <RowOpen />
              </tr>
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
