"use client";

import Link from "next/link";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { PartnerPlace } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { customerPage } from "@/app/billing/private-pay/customers";
import { NoPartnerMatch, usePartnerSearch } from "./partners-table";
import { matchesPartner, partnerBadge, partnerPage, type Partner } from "./partners";

/**
 * VISIT-17, D-131: the Cards view of Community partners. A card holds what a row holds, in the same order:
 * the place's photo or initials, its name and one badge, kind and city, then its individuals, assigned staff,
 * next session and who pays (Billing sees neither assignments nor the schedule, so those lines are left out).
 * A customer with no place is a card too, and opens its billing page. D-64: the name's link covers the card.
 * Three across with room, two on a tablet, one on a phone.
 */
export function PartnerCards({ partners }: { partners: Partner[] }) {
  const [q] = usePartnerSearch();
  const shown = partners.filter((p) => matchesPartner(p, q));
  if (!shown.length) return <NoPartnerMatch />;
  const assigned = partners.some((p) => p.place?.assigned);
  const schedule = partners.some((p) => p.place?.schedule);
  return (
    <div className="@container">
      <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {shown.map((p) => (
          <li key={p.place ? p.place.id : p.customer.id} className="flex">
            {p.place ? <PlaceCard place={p.place} assigned={assigned} schedule={schedule} /> : <CustomerCard customer={p.customer} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlaceCard({ place: p, assigned, schedule }: { place: PartnerPlace; assigned: boolean; schedule: boolean }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.partners;
  const quiet = <span className="text-secondary">{w.none}</span>;
  const badge = partnerBadge(p, lang);
  const next = p.schedule?.next;
  const [first, ...others] = p.assigned ?? [];
  return (
    <Card className="row-link-host w-full">
      <CardBody className="gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={p.name} photoId={p.photoId} size="lg" shape="rounded" label={false} className="flex-none" />
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={partnerPage(p.id)} className="row-link min-w-0 truncate font-semibold">{p.name}</Link>
              {badge && <StateLabel {...badge} size="sm" />}
            </div>
            <div className="truncate text-sm text-secondary">{terms.facilityType[p.type]} · {p.city}</div>
          </div>
        </div>
        <dl className="mt-auto flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-secondary">{w.individuals}</dt>
            <dd className="tabular-nums">{p.clients || quiet}</dd>
          </div>
          {assigned && (
            <div className="flex justify-between gap-3">
              <dt className="text-secondary">{w.assigned}</dt>
              <dd className="min-w-0 truncate">{first ? (others.length ? w.andMore(first, others.length) : first) : quiet}</dd>
            </div>
          )}
          {schedule && (
            <div className="flex justify-between gap-3">
              <dt className="text-secondary">{w.next}</dt>
              <dd className="min-w-0 truncate text-end">{next ? `${terms.service[next.service]}, ${f.dateShort(next.start.day)}, ${f.clock(next.start.time)}` : quiet}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-secondary">{w.whoPays}</dt>
            <dd className="min-w-0 truncate">{p.customer ? (p.customer.name === p.name ? w.paysItself : p.customer.name) : quiet}</dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}

function CustomerCard({ customer: c }: { customer: Extract<Partner, { place: null }>["customer"] }) {
  const { t } = useWords();
  return (
    <Card className="row-link-host w-full">
      <CardBody className="gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={c.name} photoId={null} size="lg" shape="rounded" label={false} className="flex-none" />
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={customerPage(c.id)} className="row-link min-w-0 truncate font-semibold">{c.name}</Link>
              {!c.active && <StateLabel tone="muted" text={t.settings.facilities.inactive} size="sm" />}
            </div>
            <div className="truncate text-sm text-secondary">{[t.settings.facilities.privatePay, c.city].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
        <p className="mt-auto border-t border-base-300 pt-3 text-sm text-secondary">{t.office.partners.onlyPay}</p>
      </CardBody>
    </Card>
  );
}
