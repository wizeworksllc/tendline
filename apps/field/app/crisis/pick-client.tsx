"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Badge, Card, CardBody, EmptyState, Field, FieldControl, FieldLabel, Heading, Input, Table } from "@wizeworks/silicaui-react";
import { ChevronRight, Search } from "@tendline/ui/icons";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { useWords } from "@/components/lang";
import { clientName } from "@/lib/format";
import type { PickableClient } from "./data";

/**
 * Find the client by first name, last name or UCI. Opening one starts the call log with their plan.
 * F16 (D-65): one list at every width, the compact table the Clients list uses. On a phone each row is a
 * card: the name and "No plan" on line 1, the UCI under it. From 36rem of list it is a table: Client, UCI.
 * The whole row opens the call log (D-64). The question sits at the left above the card and the search at the right
 * (ListToolbar, "Search on list pages" in layout.md).
 */
export function PickClient({ clients, call }: { clients: PickableClient[]; /** CRISIS-06: the phone call being logged. */ call?: string }) {
  const { t } = useWords();
  const [q, setQ] = useState("");
  const hintId = useId();
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return clients;
    return clients.filter((c) => {
      const hay = `${c.firstName} ${c.lastName} ${c.uci ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [clients, q]);

  return (
    <>
      <ListToolbar
        start={
          <div className="flex min-w-0 flex-col gap-0.5">
            <Heading level={2} size={6}>{t.crisis.whoAbout}</Heading>
            <p id={hintId} className="text-sm text-secondary">{t.crisis.pickText}</p>
          </div>
        }
      >
        <Field className="w-full sm:w-72">
          <FieldLabel className="sr-only">{t.crisis.whoAbout}</FieldLabel>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
            <FieldControl
              render={<Input type="search" className="w-full pl-9" />}
              value={q}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
              placeholder={t.crisis.searchHint}
              aria-describedby={hintId}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
        </Field>
      </ListToolbar>

      {/* The list reacts to its own width: cards on a phone, a table from 36rem. */}
      <Card className="card-table @container">
        {clients.length === 0 ? (
          <CardBody>
            <EmptyState size="sm" title={t.crisis.noClients} description={t.crisis.noClientsText} />
          </CardBody>
        ) : shown.length === 0 ? (
          <CardBody>
            <EmptyState size="sm" title={t.crisis.noMatch} description={t.crisis.noMatchText} />
          </CardBody>
        ) : (
          <Table size="sm" stack="xl">
            <caption className="sr-only">{t.crisis.clients}</caption>
            <thead>
              <tr>
                <th scope="col">{t.crisis.client}</th>
                <th scope="col" className="hidden @xl:table-cell">{t.crisis.uciColumn}</th>
                <th scope="col" className="w-px">
                  <span className="sr-only">{t.crisis.clients}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id} className="row-link-host">
                  <th scope="row" className="font-normal @max-xl:pe-10">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={`/crisis/new?client=${c.id}${call ? `&call=${call}` : ""}`} className="row-link font-semibold">
                        {clientName(c)}
                      </Link>
                      {!c.plan && <Badge variant="soft" color="warning" className="shrink-0">{t.crisis.noPlan}</Badge>}
                    </div>
                    {/* On a phone the UCI joins the name's cell; from 36rem it has its own column. */}
                    {c.uci && <div className="text-sm text-secondary @xl:hidden">{t.crisis.uci(c.uci)}</div>}
                  </th>
                  <td className="hidden whitespace-nowrap tabular-nums @xl:table-cell">{c.uci ?? <span className="text-secondary">—</span>}</td>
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
