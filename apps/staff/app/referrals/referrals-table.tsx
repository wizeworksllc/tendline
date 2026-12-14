"use client";

import { createContext, use, useId, useState } from "react";
import Link from "next/link";
import { Badge, Card, EmptyState, Input, Table } from "@wizeworks/silicaui-react";
import { REFERRAL_FINAL, type ReferralStatus, type ReferralSummary } from "@tendline/contracts";
import { CircleCheck, CircleDashed, CircleX, Clock, AlertTriangle, Search } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { received } from "@/lib/crisis";
import { listName } from "@/lib/clients";
import { clockState, type ClockFields, type ClockTone } from "@/lib/referrals";
import { useWords } from "@/components/lang";

const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

/** Holds the words typed in the search box. They filter the list in the browser and never reach a URL. */
export function ReferralSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

export function ReferralSearchBox() {
  const { t } = useWords();
  const [q, setQ] = use(SearchContext);
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">{t.clients.referrals.search}</label>
      <div className="relative w-full sm:w-64">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secondary" />
        <Input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.clients.referrals.search} className="w-full pl-9" />
      </div>
    </>
  );
}

function matches(r: ReferralSummary, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [`${r.firstName} ${r.lastName}`, r.coordinator.name, r.regionalCenter.shortName ?? r.regionalCenter.name].some((x) => x.toLowerCase().includes(s));
}

const CLOCK_ICON: Record<ClockTone, { Icon: typeof Clock; className: string }> = {
  overdue: { Icon: CircleX, className: "text-error" },
  soon: { Icon: AlertTriangle, className: "text-warning" },
  running: { Icon: Clock, className: "text-secondary" },
  answered: { Icon: CircleCheck, className: "text-success" },
  late: { Icon: AlertTriangle, className: "text-warning" },
};

/**
 * REF-04: the clock as an icon and words, red when overdue and amber in the last hours.
 * One line: in a narrow cell the words are cut, and the whole text stays in the title.
 */
export function ReferralClock({ r }: { r: ClockFields }) {
  const { lang } = useWords();
  const c = clockState(r, lang);
  const { Icon, className } = CLOCK_ICON[c.tone];
  return (
    <span className="flex min-w-0 items-center gap-2" title={c.text}>
      <Icon aria-hidden className={`size-4 flex-none ${className}`} />
      <span className={`truncate ${c.tone === "overdue" ? "font-semibold text-error" : ""}`}>{c.text}</span>
    </span>
  );
}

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

/**
 * REF-04, REF-05: the queue, soonest due first. Choosing a row opens the referral in the panel beside the list.
 * CLIENT-01: whoever may open this list sees the person's full name in the panel, so the list names them in full too.
 * D-64: each row has one link, stretched over the row. Stacked on a phone a row is three short lines:
 * the name, when and how it came, then the clock with the status at its end.
 */
export function ReferralsTable({ items, selected, today, query }: { items: ReferralSummary[]; selected: string | null; today: string; query: string }) {
  const { lang, t, terms } = useWords();
  const w = t.clients.referrals;
  const [q] = use(SearchContext);
  const shown = items.filter((r) => matches(r, q));
  const href = (id: string) => `/referrals?${new URLSearchParams([...new URLSearchParams(query), ["referral", id]])}`;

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
            <th scope="col">{w.person}</th>
            <th scope="col">{w.received}</th>
            <th scope="col" className="hidden @3xl:table-cell">{t.clients.field.service}</th>
            <th scope="col" className="hidden @4xl:table-cell">{w.coordinator}</th>
            <th scope="col">{w.response}</th>
            <th scope="col">{t.clients.field.status}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const waiting = r.status === "waitlisted" || r.status === "declined";
            const done = REFERRAL_FINAL.includes(r.status);
            const center = r.regionalCenter.shortName ?? r.regionalCenter.name;
            return (
              <tr key={r.id} className="row-link-host" aria-current={r.id === selected ? "true" : undefined}>
                <th scope="row" className="max-w-56 font-normal @max-lg:max-w-none">
                  <div className="flex min-w-0 flex-col @max-lg:flex-row @max-lg:items-baseline @max-lg:gap-2">
                    <Link href={href(r.id)} scroll={false} className="row-link min-w-0 truncate font-semibold">
                      {listName(r)}
                    </Link>
                    <span className="min-w-0 truncate text-sm text-secondary">
                      {w.born(r.dob.slice(0, 4))}
                      <span className="@3xl:hidden"> · {terms.service[r.service]}</span>
                    </span>
                  </div>
                </th>
                {/* Stacked on a phone, when and how it came takes its own line under the name. */}
                <td className="whitespace-nowrap @max-lg:basis-full">
                  <div className="flex flex-col @max-lg:flex-row @max-lg:items-baseline @max-lg:gap-2">
                    <span>{received(r.receivedAt, today, lang)}</span>
                    <span className="text-sm text-secondary">{terms.referralSource[r.source]} · {center}</span>
                  </div>
                </td>
                <td className="hidden @3xl:table-cell">
                  <div className="flex flex-col items-start gap-1">
                    <span className="whitespace-nowrap">{terms.service[r.service]}</span>
                    {r.reviewAge !== null && !done && <StateLabel text={w.under(r.reviewAge)} tone="warning" />}
                  </div>
                </td>
                <td className="hidden max-w-48 @4xl:table-cell">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate">{r.coordinator.name}</span>
                    {r.coordinator.phone && <span className="text-sm text-secondary whitespace-nowrap">{r.coordinator.phone}</span>}
                  </div>
                </td>
                <td className="w-full max-w-0 min-w-44 @max-lg:max-w-none @max-lg:min-w-0 @max-lg:flex-1">
                  {waiting && r.lastNote ? (
                    <span className="flex min-w-0 items-center gap-2" title={r.lastNote}>
                      <CircleDashed aria-hidden className="size-4 flex-none text-secondary" />
                      <span className="truncate">{r.lastNote}</span>
                    </span>
                  ) : (
                    <ReferralClock r={r} />
                  )}
                </td>
                <td className="whitespace-nowrap text-end">
                  <ReferralStatusBadge status={r.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
