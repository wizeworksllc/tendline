"use client";

import { createContext, use, useState } from "react";
import Link from "next/link";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { PartnerPlace } from "@tendline/contracts";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { customerPage } from "@/app/billing/private-pay/customers";
import { matchesPartner, partnerBadge, partnerPage, type Partner } from "./partners";

const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

/** Holds the words typed in the search box above the list. They filter it in the browser. */
export function PartnerSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

export function PartnerSearchBox() {
  const w = useWords().t.office.partners;
  const [q, setQ] = use(SearchContext);
  return <SearchInput aria-label={w.search} placeholder={w.search} value={q} onValueChange={setQ} className="w-full sm:w-72" />;
}

/**
 * VISIT-17 (D-111): every partner of one kind. A place opens its own page. A
 * customer with no place is in a group at the end, and opens its billing page.
 */
export function PartnersTable({ partners }: { partners: Partner[] }) {
  const { t } = useWords();
  const w = t.office.partners;
  const [q] = use(SearchContext);
  const shown = partners.filter((p) => matchesPartner(p, q));
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
      </Card>
    );
  }
  const places = shown.flatMap((p) => p.place ?? []);
  const onlyPay = shown.flatMap((p) => p.customer ?? []);
  // Billing sees neither who is assigned nor the schedule: those columns are left out, not shown empty.
  const assigned = partners.some((p) => p.place?.assigned);
  const schedule = partners.some((p) => p.place?.schedule);
  const columns = 4 + Number(assigned) + Number(schedule);
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.settings.facilities.list}</caption>
        <thead>
          <tr>
            <th scope="col">{t.settings.facilities.facility}</th>
            <th scope="col" className="hidden text-end @2xl:table-cell">{w.individuals}</th>
            {assigned && <th scope="col" className="hidden @4xl:table-cell">{w.assigned}</th>}
            {schedule && <th scope="col" className="hidden @2xl:table-cell">{w.next}</th>}
            <th scope="col" className="hidden @3xl:table-cell">{w.whoPays}</th>
          </tr>
        </thead>
        {places.length > 0 && (
          <tbody>
            {places.map((p) => <PlaceRow key={p.id} place={p} assigned={assigned} schedule={schedule} />)}
          </tbody>
        )}
        {onlyPay.length > 0 && (
          <tbody>
            {places.length > 0 && (
              <tr className="bg-base-200">
                <th scope="rowgroup" colSpan={columns} className="text-start font-normal">
                  <span className="font-semibold">{w.onlyPay}</span> <span className="text-secondary">{w.onlyPayText}</span>
                </th>
              </tr>
            )}
            {onlyPay.map((c) => (
              <tr key={c.id} className="row-link-host">
                <th scope="row" colSpan={columns} className="font-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link href={customerPage(c.id)} className="link link-hover font-semibold row-link">{c.name}</Link>
                      {!c.active && <StateLabel tone="muted" text={t.settings.facilities.inactive} />}
                    </span>
                    <span className="text-sm text-secondary">{[t.settings.facilities.privatePay, c.city].filter(Boolean).join(" · ")}</span>
                  </span>
                </th>
              </tr>
            ))}
          </tbody>
        )}
      </Table>
    </Card>
  );
}

function PlaceRow({ place: p, assigned, schedule }: { place: PartnerPlace; assigned: boolean; schedule: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.partners;
  const quiet = <span className="text-secondary">{w.none}</span>;
  const badge = partnerBadge(p, lang);
  const next = p.schedule?.next;
  const [first, ...others] = p.assigned ?? [];
  const when = next && `${f.dateShort(next.start.day)}, ${f.clock(next.start.time)}`;
  return (
    <tr className="row-link-host">
      <th scope="row" className="font-normal">
        <span className="flex flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={partnerPage(p.id)} className="link link-hover font-semibold row-link">{p.name}</Link>
            {badge && <StateLabel {...badge} />}
          </span>
          <span className="text-sm text-secondary">{terms.facilityType[p.type]} · {p.city}</span>
          {/* With no room for the columns, how many live here and what is next go under the name. */}
          <span className="@2xl:hidden">{[t.settings.facilities.clientsN(p.clients), next && `${terms.service[next.service]} ${when}`].filter(Boolean).join(" · ")}</span>
        </span>
      </th>
      <td className="hidden text-end tabular-nums @2xl:table-cell">{p.clients || quiet}</td>
      {assigned && <td className="hidden @4xl:table-cell">{first ? (others.length ? w.andMore(first, others.length) : first) : quiet}</td>}
      {schedule && (
        <td className="hidden @2xl:table-cell">
          {next ? (
            <span className="flex flex-col gap-0.5">
              <span className="whitespace-nowrap">{when}</span>
              <span className="text-sm text-secondary">{terms.service[next.service]}</span>
            </span>
          ) : (
            quiet
          )}
        </td>
      )}
      <td className="hidden @3xl:table-cell">{p.customer ? (p.customer.name === p.name ? w.paysItself : p.customer.name) : quiet}</td>
    </tr>
  );
}
