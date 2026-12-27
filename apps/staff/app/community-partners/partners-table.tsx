"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import type { CustomerSummary, PartnerPlace } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { RowShown } from "@tendline/ui/list-rows";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { customerPage } from "@/app/billing/private-pay/customers";
import { PARTNER_SORT_START, partnerColumns, type PartnerSort } from "./filters";
import { partnerBadge, partnerId, partnerPage, type Partner } from "./partners";

/**
 * VISIT-17 (D-111): one row a partner. A place opens its own page; a customer with no place here opens its billing page.
 * PLAT-12, D-131: each row shows the place's photo, or its initials.
 */
export function PartnersTable({ partners, assigned, schedule }: { partners: Partner[]; assigned: boolean; schedule: boolean }) {
  const { t } = useWords();
  const columns = partnerColumns(t);
  const head = (key: PartnerSort, className?: string) => <SortHead column={columns[key]} start={PARTNER_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{t.settings.facilities.list}</caption>
        <thead>
          <tr>
            {head("name")}
            {head("clients", "hidden text-end @2xl:table-cell")}
            {assigned && head("assigned", "hidden @4xl:table-cell")}
            {schedule && head("next", "hidden @2xl:table-cell")}
            {head("payer", "hidden @3xl:table-cell")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {partners.map((p) => (
            <RowShown key={partnerId(p)} id={partnerId(p)}>
              {p.place ? <PlaceRow place={p.place} assigned={assigned} schedule={schedule} /> : <CustomerRow customer={p.customer} assigned={assigned} schedule={schedule} />}
            </RowShown>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function CustomerRow({ customer: c, assigned, schedule }: { customer: CustomerSummary; assigned: boolean; schedule: boolean }) {
  const { t } = useWords();
  const w = t.office.partners;
  const quiet = <span className="text-secondary">{w.none}</span>;
  return (
    <tr className="row-link-host">
      <th scope="row" className="font-normal">
        <span className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={c.name} photoId={null} size="sm" shape="rounded" label={false} className="flex-none" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={customerPage(c.id)} className="link link-hover font-semibold row-link">{c.name}</Link>
              {!c.active && <StateLabel tone="muted" text={t.settings.facilities.inactive} />}
            </span>
            <span className="text-sm text-secondary">{[t.settings.facilities.privatePay, c.city].filter(Boolean).join(" · ")}</span>
          </span>
        </span>
      </th>
      <td className="hidden text-end @2xl:table-cell">{quiet}</td>
      {assigned && <td className="hidden @4xl:table-cell">{quiet}</td>}
      {schedule && <td className="hidden @2xl:table-cell">{quiet}</td>}
      <td className="hidden @3xl:table-cell">{w.paysItself}</td>
      <OpenCell />
    </tr>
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
        <span className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={p.name} photoId={p.photoId} size="sm" shape="rounded" label={false} className="flex-none" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={partnerPage(p.id)} className="link link-hover font-semibold row-link">{p.name}</Link>
              {badge && <StateLabel {...badge} />}
            </span>
            <span className="text-sm text-secondary">{terms.facilityType[p.type]} · {p.city}</span>
            {/* With no room for the columns, how many live here and what is next go under the name. */}
            <span className="@2xl:hidden">{[t.settings.facilities.clientsN(p.clients), next && `${terms.service[next.service]} ${when}`].filter(Boolean).join(" · ")}</span>
          </span>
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
      <OpenCell />
    </tr>
  );
}
