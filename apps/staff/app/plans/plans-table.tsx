"use client";

import Link from "next/link";
import { createContext, use, useState } from "react";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { PlanSummary } from "@tendline/contracts";
import { IndexFilters } from "@/components/index-filters";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName, listName } from "@/lib/clients";
import { planAction, planState, planWhen, signatureCount, type PlanRights } from "@/lib/plans";
import { useWords } from "@/components/lang";

// The search box sits in the toolbar and the table below it, so they share the words typed.
// The words stay in the browser: a client's name never goes into the address or a log.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function PlanSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

type Choice = { value: string; label: string; count: number };

/**
 * CLIENT-02, D-131: the row above the plan list, on the shared index toolbar. Status first (it starts on Need
 * action), the plan type beside it on a wide screen, and a BCBA in the Filters panel for people who see every
 * client (an empty list leaves it out). Then the search box, whose words stay in the browser.
 */
export function PlanFilters({ statuses, types, bcbas }: { statuses: Choice[]; types: Choice[]; bcbas: { id: string; name: string }[] }) {
  const { t } = useWords();
  const w = t.clients.plans;
  const [q, setQ] = use(SearchContext);
  return (
    <IndexFilters
      path="/plans"
      title={w.filtersTitle}
      filters={[
        { key: "view", label: w.statusTabs, place: "row", start: "action", options: statuses },
        { key: "type", label: w.types, place: "wide", options: types },
        ...(bcbas.length
          ? [{ key: "bcba", label: t.clients.field.bcba, place: "panel" as const, options: [{ value: "", label: w.allBcbas }, ...bcbas.map((b) => ({ value: b.id, label: b.name }))] }]
          : []),
      ]}
    >
      <SearchInput aria-label={w.search} placeholder={w.search} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
    </IndexFilters>
  );
}

function matches(p: PlanSummary, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [fullName(p.client), clientInitials(p.client), p.client.uci ?? "", p.title].some((x) => x.toLowerCase().includes(s));
}

/**
 * CLIENT-02: the current version of each plan, with where it stands and the next thing to do.
 * The list holds only plans of clients the reader may see, so it names them in full, as Today and
 * Approvals do (CLIENT-01). One link per row (D-64): the plan's name, stretched over the row; its
 * accessible name says the next step ("Record signatures"), so a second link to the same place is gone.
 */
export function PlansTable({ items, today, can }: { items: PlanSummary[]; today: string; can: PlanRights }) {
  const { lang, t } = useWords();
  const w = t.clients.plans;
  const [q] = use(SearchContext);
  const shown = items.filter((p) => matches(p, q));
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
      </Card>
    );
  }
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{w.client}</th>
            <th scope="col">{w.plan}</th>
            <th scope="col">{t.clients.field.status}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.signatures}</th>
            <th scope="col" className="hidden @3xl:table-cell">{w.updated}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((p) => {
            const next = planAction(p, today, can, lang);
            return (
              <tr key={p.id} className="row-link-host">
                <th scope="row" className="font-semibold whitespace-nowrap">{listName(p.client)}</th>
                <td>
                  <Link
                    href={`/plans/${p.id}`}
                    aria-label={w.rowLink(p.title, p.version, listName(p.client), next)}
                    className="link link-hover row-link"
                  >
                    {p.title}
                  </Link>
                  <span className="ml-1.5 text-sm text-secondary tabular-nums">v{p.version}</span>
                </td>
                <td className="whitespace-nowrap">
                  <StateLabel {...planState(p, today, lang)} />
                </td>
                <td data-label={w.signatures} className="hidden tabular-nums @2xl:table-cell">{signatureCount(p, lang)}</td>
                <td data-label={w.updated} className="hidden text-secondary @3xl:table-cell">{planWhen(p, today, lang)}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
