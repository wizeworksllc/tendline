"use client";

import { createContext, use, useState } from "react";
import Link from "next/link";
import { Badge, Card, CardBody, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { ReferralStatus, ReferralSummary, ReferralView } from "@tendline/contracts";
import { AlertTriangle, CircleX } from "@tendline/ui/icons";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { useWords } from "@/components/lang";
import { fullName } from "@/lib/clients";
import { received } from "@/lib/crisis";
import { isOpen, personBadge, referralPage, shortCenter, standing } from "./referrals";

const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

/** Holds the words typed in the search box. They filter the list in the browser and never reach a URL. */
export function ReferralSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

export function ReferralSearchBox() {
  const w = useWords().t.clients.referrals;
  const [q, setQ] = use(SearchContext);
  return <SearchInput aria-label={w.search} placeholder={w.searchHint} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />;
}

function matches(r: ReferralSummary, q: string) {
  const s = q.trim().toLowerCase();
  return !s || [fullName(r), r.coordinator.name, r.regionalCenter.name, r.regionalCenter.shortName ?? ""].some((x) => x.toLowerCase().includes(s));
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
  const { lang, t, terms } = useWords();
  const w = t.clients.referrals;
  const badge = personBadge(r, lang);
  return (
    <tr className="row-link-host">
      <th scope="row" className="font-normal">
        <span className="flex flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={referralPage(r.id)} className="link link-hover font-semibold row-link">{fullName(r)}</Link>
            {badge && <StateLabel text={badge} tone="warning" />}
          </span>
          <span className="text-sm text-secondary">{w.serviceAge(terms.service[r.service], r.age)}</span>
          {/* With no room for the columns, what to do and who to call go under the name. */}
          <span className="mt-1 @xl:hidden"><Standing r={r} today={today} /></span>
          <span className="text-sm text-secondary @3xl:hidden">{r.coordinator.name}, {shortCenter(r.regionalCenter)}</span>
        </span>
      </th>
      <td className="hidden @xl:table-cell"><Standing r={r} today={today} /></td>
      <td className="hidden whitespace-nowrap @2xl:table-cell">
        <span className="flex flex-col gap-0.5">
          <span>{received(r.receivedAt, today, lang)}</span>
          <span className="text-sm text-secondary">{terms.referralSource[r.source]}, {shortCenter(r.regionalCenter)}</span>
        </span>
      </td>
      <td className="hidden @3xl:table-cell">
        <span className="flex flex-col gap-0.5">
          <span>{r.coordinator.name}</span>
          {r.coordinator.phone && <span className="text-sm whitespace-nowrap text-secondary">{r.coordinator.phone}</span>}
        </span>
      </td>
    </tr>
  );
}

type Group = { key: string; title: string | null; text: string | null; rows: ReferralSummary[] };

/** Open referrals come in two groups, who needs a first answer and who the office talks with; any other status is one. */
function groupsOf(shown: ReferralSummary[], view: ReferralView, w: ReturnType<typeof useWords>["t"]["clients"]["referrals"]): Group[] {
  if (view !== "open") return [{ key: view, title: null, text: null, rows: shown }];
  const fresh = shown.filter((r) => r.status === "new");
  const talking = shown.filter((r) => r.status === "contacted");
  return [
    { key: "new", title: w.group.new(fresh.length), text: w.group.newText, rows: fresh },
    { key: "talking", title: w.group.talking(talking.length), text: w.group.talkingText, rows: talking },
  ].filter((g) => g.rows.length);
}

/**
 * REF-04, REF-05 (D-117): who needs a first answer, the least time left on top,
 * then who the office talks with. A row or card opens the referral's own page.
 * D-131: the same rows as a table or as cards (?view=cards); the search words filter both, in the browser.
 */
export function ReferralsTable({ items, view, today, cards }: { items: ReferralSummary[]; view: ReferralView; today: string; cards: boolean }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const [q] = use(SearchContext);
  const shown = items.filter((r) => matches(r, q));
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
      </Card>
    );
  }
  const groups = groupsOf(shown, view, w);
  if (cards) return <ReferralCards groups={groups} today={today} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            <th scope="col">{w.person}</th>
            <th scope="col" className="hidden @xl:table-cell">{view === "all" ? t.office.billing.status : isOpen(shown[0]!) ? w.nextStep : w.decision}</th>
            <th scope="col" className="hidden @2xl:table-cell">{w.cameIn}</th>
            <th scope="col" className="hidden @3xl:table-cell">{w.coordinator}</th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.key}>
            {g.title && (
              <tr className="bg-base-200">
                <th scope="rowgroup" colSpan={4} className="text-start font-normal">
                  <span className="font-semibold">{g.title}</span> <span className="text-secondary">{g.text}</span>
                </th>
              </tr>
            )}
            {g.rows.map((r) => <ReferralRow key={r.id} r={r} today={today} />)}
          </tbody>
        ))}
      </Table>
    </Card>
  );
}

/**
 * REF-04, D-131: the Cards view. A card holds what a row holds, in the same order: the person's initials (a
 * referral has no photo), name and badge, service and age, the next step or decision, when and how it came, and
 * the Service Coordinator. D-64: the name's link covers the card. Three across with room, two on a tablet, one on a phone.
 */
function ReferralCards({ groups, today }: { groups: Group[]; today: string }) {
  const { lang, t, terms } = useWords();
  const w = t.clients.referrals;
  return (
    <div className="@container flex flex-col gap-page">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.title ?? undefined} className="flex flex-col gap-3">
          {g.title && (
            <p>
              <span className="font-semibold">{g.title}</span> <span className="text-secondary">{g.text}</span>
            </p>
          )}
          <ul className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {g.rows.map((r) => {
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
        </section>
      ))}
    </div>
  );
}
