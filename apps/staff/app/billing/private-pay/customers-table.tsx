"use client";

import { createContext, use, useState } from "react";
import Link from "next/link";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { CustomerSummary } from "@tendline/contracts";
import { IndexFilters } from "@/components/index-filters";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { BASE, rateText } from "@/lib/private-pay";
import { customerPage, matchesCustomer } from "./customers";

const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

/** Holds the words typed in the search box above the list. They filter it in the browser. */
export function CustomerSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

/**
 * BILL-07, D-131: the row above the list. Status (Active or Inactive, with counts) is its one filter and starts
 * on Active; the search box sits at the end, and its words stay in the browser.
 */
export function CustomerFilters({ statuses }: { statuses: { value: string; label: string; count: number }[] }) {
  const w = useWords().t.office.customers;
  const [q, setQ] = use(SearchContext);
  return (
    <IndexFilters path={`${BASE}/customers`} title={w.filtersTitle} filters={[{ key: "view", label: w.views, place: "row", start: "active", options: statuses }]}>
      <SearchInput aria-label={w.search} placeholder={w.search} value={q} onValueChange={setQ} className="w-full sm:w-72" />
    </IndexFilters>
  );
}

/** BILL-07 (D-110): the customers of one tab. The row opens the customer. */
export function CustomersTable({ rows }: { rows: CustomerSummary[] }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.customers;
  const billing = t.shared.billing;
  const [q] = use(SearchContext);
  const shown = rows.filter((cu) => matchesCustomer(cu, q));
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
      </Card>
    );
  }
  const payment = (cu: CustomerSummary) =>
    cu.daysLate > 0 ? <StateLabel tone="error" text={billing.overdue} note={billing.daysLate(cu.daysLate)} /> : cu.dueOn ? <StateLabel tone="waiting" text={billing.dueWord} note={f.dateShort(cu.dueOn)} /> : null;
  const quiet = <span className="text-secondary">{w.none}</span>;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.listTitle}</caption>
        <thead>
          <tr>
            <th scope="col">{w.customer}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.ratesToday}</th>
            <th scope="col" className="hidden @5xl:table-cell">{w.daysToPay}</th>
            <th scope="col" className="hidden text-end @2xl:table-cell">{w.notBilled}</th>
            <th scope="col" className="hidden text-end @2xl:table-cell">{w.owed}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.payment}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((cu) => {
            // One badge: with no rates it can't be billed at all, so the missing email waits.
            const gap = cu.active ? (!cu.hasRates ? w.noRatesBadge : !cu.email ? w.noEmailBadge : null) : null;
            // Work with no rate has no amount yet: its sessions show alone.
            const sessions = cu.unbilled && t.office.privatePay.sessions(cu.unbilled.sessionIds.length);
            const work = cu.unbilled?.amountCents ? f.money(cu.unbilled.amountCents) : null;
            const money = [cu.openCents ? w.owedShort(f.money(cu.openCents)) : null, sessions && w.notBilledShort(work ?? sessions)].filter(Boolean).join(" · ");
            return (
              <tr key={cu.id} className="row-link-host">
                <th scope="row" className="font-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={customerPage(cu.id)} className="link link-hover font-semibold row-link">{cu.name}</Link>
                      {gap && <StateLabel tone="warning" text={gap} />}
                    </span>
                    <span className="text-sm text-secondary">{[!cu.active && w.inactiveTab, cu.contactName ?? w.noContact, cu.city].filter(Boolean).join(" · ")}</span>
                    {/* With no room for the money columns, the money and where it stands go under the name. */}
                    {money && <span className="tabular-nums @2xl:hidden">{money}</span>}
                    {cu.openCents > 0 && <span className="@4xl:hidden">{payment(cu)}</span>}
                  </span>
                </th>
                <td className="hidden @2xl:table-cell">
                  {cu.rates.length ? (
                    <span className="flex flex-col gap-0.5">
                      {cu.rates.map((r) => (
                        <span key={r.id} className="whitespace-nowrap">
                          {terms.service[r.service]} <span className="tabular-nums">{rateText(r.rateCents, r.unit, lang)}</span>
                        </span>
                      ))}
                    </span>
                  ) : (
                    quiet
                  )}
                </td>
                <td className="hidden tabular-nums @5xl:table-cell">{cu.termsDays === 0 ? w.onReceipt : cu.termsDays}</td>
                <td className="hidden text-end tabular-nums @2xl:table-cell">
                  {sessions ? (
                    <span className="flex flex-col gap-0.5">
                      {work && <span className="font-semibold">{work}</span>}
                      <span className="text-sm whitespace-nowrap text-secondary">{sessions}</span>
                    </span>
                  ) : (
                    quiet
                  )}
                </td>
                <td className="hidden text-end tabular-nums @2xl:table-cell">{cu.openCents ? <span className="font-semibold">{f.money(cu.openCents)}</span> : quiet}</td>
                <td className="hidden @4xl:table-cell">{payment(cu)}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
