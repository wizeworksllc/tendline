"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, use, useId, useState } from "react";
import { Card, EmptyState, Input, NativeSelect, Table } from "@wizeworks/silicaui-react";
import type { PlanSummary } from "@tendline/contracts";
import { Search } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName, listName } from "@/lib/clients";
import { planAction, planState, planWhen, signatureCount, type PlanRights } from "@/lib/plans";
import { useWords } from "@/components/lang";

// The search box sits beside the tabs and the table below, so they share the words typed.
// The words stay in the browser: a client's name never goes into the address or a log.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function PlanSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

/** Search, and a BCBA picker for people who see every client (an empty list hides it). */
export function PlanFilters({ bcbas }: { bcbas: { id: string; name: string }[] }) {
  const { t } = useWords();
  const w = t.clients.plans;
  const [q, setQ] = use(SearchContext);
  const router = useRouter();
  const params = useSearchParams();
  const searchId = useId();
  const bcbaId = useId();
  return (
    <>
      <label htmlFor={searchId} className="sr-only">{w.search}</label>
      <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
        <Input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={w.search} className="w-full pl-9" />
      </div>
      {bcbas.length > 0 && (
        <>
      <label htmlFor={bcbaId} className="sr-only">{t.clients.field.bcba}</label>
      <NativeSelect
        id={bcbaId}
        value={params.get("bcba") ?? ""}
        onChange={(e) => {
          const next = new URLSearchParams(params);
          if (e.target.value) next.set("bcba", e.target.value);
          else next.delete("bcba");
          router.replace(next.size ? `/plans?${next}` : "/plans", { scroll: false });
        }}
        className="w-full sm:w-auto"
      >
        <option value="">{w.allBcbas}</option>
        {bcbas.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </NativeSelect>
        </>
      )}
    </>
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
      <Table hover size="sm" stack="lg">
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
                <td data-label={w.plan}>
                  <Link
                    href={`/plans/${p.id}`}
                    aria-label={w.rowLink(p.title, p.version, listName(p.client), next)}
                    className="link link-hover row-link"
                  >
                    {p.title}
                  </Link>
                  <span className="ml-1.5 text-sm text-secondary tabular-nums">v{p.version}</span>
                </td>
                <td data-label={t.clients.field.status}>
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
