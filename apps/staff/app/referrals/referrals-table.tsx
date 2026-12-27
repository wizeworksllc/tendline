"use client";

import Link from "next/link";
import { Badge, Card, CardBody, Table } from "@wizeworks/silicaui-react";
import { REFERRAL_SORT_START, type ReferralList, type ReferralSort, type ReferralStatus, type ReferralSummary } from "@tendline/contracts";
import { AlertTriangle, CircleX } from "@tendline/ui/icons";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { FoundList } from "@/components/found-list";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { fullName } from "@/lib/clients";
import { received } from "@/lib/crisis";
import type { ReferralFilters } from "./data";
import { referralColumns } from "./filters";
import { nextStep, personBadge, referralPage, shortCenter, standing } from "./referrals";
import { findReferrals } from "./search-actions";

const STATUS_COLOR: Record<ReferralStatus, "primary" | "info" | "success" | "warning" | undefined> = {
  new: "primary",
  contacted: "info",
  accepted: "success",
  waitlisted: "warning",
  declined: undefined,
};

/** REF-05 D-62: every status is the same short badge. New stands out, since it is the one on the clock; declined is quiet. */
export function ReferralStatusBadge({ status }: { status: ReferralStatus }) {
  const { terms } = useWords();
  return <Badge color={STATUS_COLOR[status]} variant="soft" className="whitespace-nowrap">{terms.referralStatus[status]}</Badge>;
}

const TONE = { error: { Icon: CircleX, className: "text-error" }, warning: { Icon: AlertTriangle, className: "text-warning" } } as const;

/** REF-04 (D-117): the clock, the next step or the decision. Red when late and amber when it needs somebody, never by colour alone. */
function Standing({ r, today }: { r: ReferralSummary; today: string }) {
  const { lang } = useWords();
  const s = standing(r, today, lang);
  const mark = s.tone && TONE[s.tone];
  return (
    <span className="flex min-w-0 items-start gap-2">
      {mark && <mark.Icon aria-hidden className={`mt-1 size-4 flex-none ${mark.className}`} />}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={`font-semibold ${mark?.className ?? ""}`}>{s.text}</span>
        {s.sub && <span className="line-clamp-2 text-sm text-secondary">{s.sub}</span>}
      </span>
    </span>
  );
}

function ReferralRow({ r, today }: { r: ReferralSummary; today: string }) {
  const { lang, t, terms, f } = useWords();
  const w = t.clients.referrals;
  const badge = personBadge(r, lang);
  const next = nextStep(r, today, lang);
  const due = next.due && <StateLabel text={next.due.text} tone={next.due.tone} size="sm" />;
  return (
    <tr className="row-link-host">
      <th scope="row" className="font-normal">
        <span className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={fullName(r)} photoId={null} size="sm" label={false} className="flex-none" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link href={referralPage(r.id)} className="row-link font-semibold">{fullName(r)}</Link>
              {badge && <StateLabel text={badge} tone="warning" size="sm" />}
            </span>
            <span className="text-sm text-secondary">{w.serviceAge(terms.service[r.service], r.age)}</span>
          </span>
        </span>
      </th>
      <td>
        <span className="flex flex-col gap-0.5">
          <span>{next.text}</span>
          {next.sub && <span className="line-clamp-2 text-sm text-secondary">{next.sub}</span>}
        </span>
      </td>
      <td className="whitespace-nowrap">{due}</td>
      <td className="hidden whitespace-nowrap @3xl:table-cell">
        <span className="flex flex-col gap-0.5">
          <span>{f.dateShort(r.receivedAt.day)}</span>
          <span className="text-sm text-secondary">{terms.referralSource[r.source]}, {shortCenter(r.regionalCenter)}</span>
        </span>
      </td>
      <td className="hidden @5xl:table-cell">
        <span className="flex flex-col gap-0.5">
          <span>{r.coordinator.name}</span>
          {r.coordinator.phone && <span className="text-sm whitespace-nowrap text-secondary">{r.coordinator.phone}</span>}
        </span>
      </td>
      <OpenCell />
    </tr>
  );
}

/** REF-04: the referrals the page drew, or the ones the words typed in the search bar find. */
export function ReferralResults({ filters, cards, children }: { filters: ReferralFilters; cards: boolean; children: React.ReactNode }) {
  const w = useWords().t.clients.referrals;
  return (
    <FoundList
      filters={filters}
      find={findReferrals}
      words={{ searching: w.searching, none: w.noMatch, noneText: w.noMatchText, found: w.found }}
      show={(list: ReferralList) => <ReferralsTable items={list.items} today={list.now.day} cards={cards} />}
    >
      {children}
    </FoundList>
  );
}

/**
 * REF-04, REF-05 (D-117, D-159): each referral with its next step and the day it is due, a late one first.
 * A row or card opens the referral's own page. D-131: the same rows as a table or as cards (?view=cards).
 */
export function ReferralsTable({ items, today, cards }: { items: ReferralSummary[]; today: string; cards: boolean }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  if (cards) return <ReferralCards items={items} today={today} />;
  const columns = referralColumns(t);
  const head = (key: ReferralSort, className?: string) => <SortHead column={columns[key]} start={REFERRAL_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card>
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("person")}
            {head("step")}
            {head("due")}
            {head("came", "hidden @3xl:table-cell")}
            {head("coordinator", "hidden @5xl:table-cell")}
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((r) => <ReferralRow key={r.id} r={r} today={today} />)}
        </tbody>
      </Table>
    </Card>
  );
}

/**
 * REF-04, D-131: the Cards view. A card holds what a row holds, in the same order: the person's initials (a
 * referral has no photo), name and badge, service and age, the next step or decision, when and how it came, and
 * the Service Coordinator. D-64: the name's link covers the card. Three across with room, two on a tablet, one on a phone.
 */
function ReferralCards({ items, today }: { items: ReferralSummary[]; today: string }) {
  const { lang, t, terms } = useWords();
  const w = t.clients.referrals;
  return (
    <div className="@container">
      <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {items.map((r) => {
          const badge = personBadge(r, lang);
          return (
            <li key={r.id} className="flex">
              <Card className="row-link-host w-full">
                <CardBody className="gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={fullName(r)} photoId={null} size="lg" label={false} className="flex-none" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <Link href={referralPage(r.id)} className="row-link min-w-0 truncate font-semibold">{fullName(r)}</Link>
                        {badge && <StateLabel text={badge} tone="warning" size="sm" />}
                      </div>
                      <div className="truncate text-sm text-secondary">{w.serviceAge(terms.service[r.service], r.age)}</div>
                    </div>
                  </div>
                  <Standing r={r} today={today} />
                  <dl className="mt-auto flex flex-col gap-1.5 border-t border-base-300 pt-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{w.cameIn}</dt>
                      <dd className="min-w-0 text-end">
                        <span className="block whitespace-nowrap">{received(r.receivedAt, today, lang)}</span>
                        <span className="block truncate text-secondary">{terms.referralSource[r.source]}, {shortCenter(r.regionalCenter)}</span>
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-secondary">{w.coordinator}</dt>
                      <dd className="min-w-0 text-end">
                        <span className="block truncate">{r.coordinator.name}</span>
                        {r.coordinator.phone && <span className="block whitespace-nowrap text-secondary">{r.coordinator.phone}</span>}
                      </dd>
                    </div>
                  </dl>
                </CardBody>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
