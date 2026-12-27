"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CustomerSummary } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import { SortHead } from "@/components/list-parts";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { rateText } from "@/lib/private-pay";
import { CUSTOMER_SORT_START, customerColumns, type CustomerSort } from "./customer-list";
import { customerPage } from "./customers";

/** BILL-07 (D-110): the customers, inside the page's `ListRows`. The row opens the customer. */
export function CustomersTable({ rows }: { rows: CustomerSummary[] }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.customers;
  const billing = t.shared.billing;
  const columns = customerColumns(t);
  const head = (key: CustomerSort, className?: string) => <SortHead column={columns[key]} start={CUSTOMER_SORT_START} {...(className ? { className } : {})} />;
  const payment = (cu: CustomerSummary) =>
    cu.daysLate > 0 ? <StateLabel tone="error" text={billing.overdue} note={billing.daysLate(cu.daysLate)} /> : cu.dueOn ? <StateLabel tone="waiting" text={billing.dueWord} note={f.dateShort(cu.dueOn)} /> : null;
  const quiet = <span className="text-secondary">{w.none}</span>;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.listTitle}</caption>
        <thead>
          <tr>
            {head("name")}
            <th scope="col" className="hidden @2xl:table-cell">{w.ratesToday}</th>
            {head("terms", "hidden @5xl:table-cell")}
            {head("work", "hidden text-end @2xl:table-cell")}
            {head("owed", "hidden text-end @2xl:table-cell")}
            {head("late", "hidden @4xl:table-cell")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {rows.map((cu) => {
            // One badge: with no rates it can't be billed at all, so the missing email waits.
            const gap = cu.active ? (!cu.hasRates ? w.noRatesBadge : !cu.email ? w.noEmailBadge : null) : null;
            // Work with no rate has no amount yet: its sessions show alone.
            const sessions = cu.unbilled && t.office.privatePay.sessions(cu.unbilled.sessionIds.length);
            const work = cu.unbilled?.amountCents ? f.money(cu.unbilled.amountCents) : null;
            const money = [cu.openCents ? w.owedShort(f.money(cu.openCents)) : null, sessions && w.notBilledShort(work ?? sessions)].filter(Boolean).join(" · ");
            return (
              <RowShown key={cu.id} id={cu.id}>
              <tr className="row-link-host">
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
                <OpenCell />
              </tr>
              </RowShown>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
