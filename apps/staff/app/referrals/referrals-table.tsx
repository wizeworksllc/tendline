"use client";

import { createContext, use, useId, useState } from "react";
import Link from "next/link";
import { Badge, Card, EmptyState, Input, Table } from "@wizeworks/silicaui-react";
import { REFERRAL_FINAL, type ReferralStatus, type ReferralSummary } from "@tendline/contracts";
import { CircleCheck, CircleDashed, CircleX, Clock, AlertTriangle, Search } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { received } from "@/lib/crisis";
import { clockState, shortName, type ClockFields, type ClockTone } from "@/lib/referrals";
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

/** REF-04: the clock as an icon and words, red when overdue and amber in the last hours. */
export function ReferralClock({ r }: { r: ClockFields }) {
  const { lang } = useWords();
  const c = clockState(r, lang);
  const { Icon, className } = CLOCK_ICON[c.tone];
  return (
    <span className="flex items-start gap-2">
      <Icon aria-hidden className={`mt-0.5 size-4 flex-none ${className}`} />
      <span className={c.tone === "overdue" ? "font-semibold text-error" : undefined}>{c.text}</span>
    </span>
  );
}

/** New stands out, since it is the one on the clock; accepted reads as done; the rest are quiet. */
export function ReferralStatusBadge({ status }: { status: ReferralStatus }) {
  const { terms } = useWords();
  if (status === "new") return <Badge color="primary" variant="soft">{terms.referralStatus.new}</Badge>;
  if (status === "accepted") return <StateLabel text={terms.referralStatus.accepted} tone="ok" />;
  return <StateLabel text={terms.referralStatus[status]} tone="muted" />;
}

/** REF-04, REF-05: the queue. Choosing a person opens the referral in the panel beside the list. */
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
    <Card className="@container">
      <Table hover stack="lg">
        <thead>
          <tr>
            <th scope="col">{w.received}</th>
            <th scope="col">{w.person}</th>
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
            return (
              <tr key={r.id} className="row-link-host" aria-current={r.id === selected ? "true" : undefined}>
                <th scope="row" className="font-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold whitespace-nowrap">{received(r.receivedAt, today, lang)}</span>
                    <span className="text-sm text-secondary">{terms.referralSource[r.source]} · {r.regionalCenter.shortName ?? r.regionalCenter.name}</span>
                  </span>
                </th>
                <td data-label={w.person}>
                  <span className="flex flex-col gap-0.5">
                    <Link href={href(r.id)} scroll={false} className="link link-hover font-semibold row-link">
                      {shortName(r)}
                    </Link>
                    <span className="text-sm text-secondary">
                      {w.born(r.dob.slice(0, 4))}
                      <span className="@3xl:hidden"> · {terms.service[r.service]}</span>
                    </span>
                  </span>
                </td>
                <td data-label={t.clients.field.service} className="hidden @3xl:table-cell">
                  <span className="flex flex-col items-start gap-1">
                    {terms.service[r.service]}
                    {r.reviewAge !== null && !done && <StateLabel text={w.under(r.reviewAge)} tone="warning" />}
                  </span>
                </td>
                <td data-label={w.coordinator} className="hidden @4xl:table-cell">
                  <span className="flex flex-col gap-0.5">
                    <span>{r.coordinator.name}</span>
                    {r.coordinator.phone && <span className="text-sm text-secondary whitespace-nowrap">{r.coordinator.phone}</span>}
                  </span>
                </td>
                <td data-label={w.response}>
                  {waiting && r.lastNote ? (
                    <span className="flex items-start gap-2">
                      <CircleDashed aria-hidden className="mt-0.5 size-4 flex-none text-secondary" />
                      <span>{r.lastNote}</span>
                    </span>
                  ) : (
                    <ReferralClock r={r} />
                  )}
                </td>
                <td data-label={t.clients.field.status} className="basis-full">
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
