"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState } from "react";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { ApprovalItem, ApprovalList, ApprovalView } from "@tendline/contracts";
import { ArrowDown, ChevronRight } from "@tendline/ui/icons";
import { IndexFilters } from "@/components/index-filters";
import { PersonAvatar } from "@/components/person-avatar";
import { ServiceDone } from "@/components/service-done";
import { StateLabel } from "@/components/state-label";
import { clientInitials, fullName } from "@/lib/clients";
import { logState, openLogHref } from "@/lib/service-logs";
import { viewFilter } from "@/lib/usage";
import { flagReason } from "@/lib/visits";
import { useWords } from "@/components/lang";
import { findServiceLogs } from "./actions";
import { daysWaiting, waitingSince } from "./waiting";

/** How long typing has to pause before All is searched. */
const SEARCH_AFTER_MS = 300;

// The search box sits in the filters row and the table sits below, so they share the words typed.
// The words stay in the browser: a client's name never goes into the address or a log.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function ApprovalSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

/**
 * APPR-02, D-131, D-146: the top of the list's card: the status with its counts, the service and the consultant,
 * then the search box. The words typed stay in the browser.
 */
export function ApprovalFilters({ start, statuses, services, staff }: { start: ApprovalView; statuses: { value: string; label: string; count: number }[]; services: { value: string; label: string }[]; staff: { id: string; name: string }[] }) {
  const { lang, t: words } = useWords();
  const t = words.visits.approvals;
  const [q, setQ] = use(SearchContext);
  return (
    <IndexFilters
      path="/approvals"
      title={t.filtersTitle}
      filters={[
        viewFilter(lang),
        { key: "view", label: t.status, place: "row", start, resets: ["page"], options: statuses },
        { key: "service", label: t.service, place: "wide", resets: ["page"], options: [{ value: "", label: words.serviceLogs.allServices }, ...services] },
        { key: "staff", label: t.consultant, place: "wide", resets: ["page"], options: [{ value: "", label: t.allConsultants }, ...staff.map((s) => ({ value: s.id, label: s.name }))] },
      ]}
    >
      <SearchInput aria-label={t.search} placeholder={t.search} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
    </IndexFilters>
  );
}

function matches(v: ApprovalItem, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [fullName(v.client), clientInitials(v.client), v.client.uci ?? "", v.staff.name].some((x) => x.toLowerCase().includes(s));
}

type Found = { q: string; list: ApprovalList | null };

/** D-139: All comes a page at a time, so its search asks the API; a queue is here whole, and is searched here. */
function useFound(q: string, staff: string | undefined, service: string | undefined, on: boolean): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  const words = on ? q.trim() : "";
  useEffect(() => {
    if (!words) return;
    let current = true;
    const timer = setTimeout(() => {
      findServiceLogs({ q: words, ...(staff ? { staff } : {}), ...(service ? { service } : {}) }).then(
        (list) => current && setFound({ q: words, list }),
        () => current && setFound({ q: words, list: null }),
      );
    }, SEARCH_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [words, staff, service]);
  return found?.q === words ? found : null;
}

/**
 * D-146: the service logs. The service and its units on one line, what was done under them in one grey line,
 * whole on hover. To review and Sent back also say why; To review says for how
 * long, the longest first. The row opens the log (D-64):
 * one link, stretched over the whole row, so keyboard and screen reader meet it once with the row's name.
 */
export function ApprovalsTable({ items, view, staff, service, today }: { items: ApprovalItem[]; view: ApprovalView; staff: string | undefined; service: string | undefined; today: string }) {
  const { lang, t: words, f } = useWords();
  const t = words.visits.approvals;
  const w = words.serviceLogs;
  const [q] = use(SearchContext);
  const searching = view === "all" && q.trim() !== "";
  const found = useFound(q, staff, service, view === "all");
  const shown = searching ? (found?.list?.items ?? []) : items.filter((v) => matches(v, q));
  const waiting = view === "review";

  if (searching && !found?.list) {
    return (
      <Card>
        <EmptyState size="sm" role="status" title={found ? t.searchFailed : t.searching} />
      </Card>
    );
  }
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={t.noMatch} description={t.noMatchText} />
      </Card>
    );
  }
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{t.client}</th>
            <th scope="col">{t.visit}</th>
            <th scope="col">{w.serviceDone}</th>
            <th scope="col">{t.consultant}</th>
            <th scope="col">{w.statusHead}</th>
            {waiting && (
              <th scope="col" aria-sort="descending" className="text-end">
                <span className="inline-flex items-center gap-1" title={t.oldestFirst}>
                  {t.waitingHead}
                  <ArrowDown aria-hidden className="size-3.5" />
                </span>
              </th>
            )}
            <th className="@max-xl:hidden"><span className="sr-only">{w.open}</span></th>
          </tr>
        </thead>
        <tbody>
          {shown.map((v) => {
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const name = fullName(v.client);
            const state = logState(v.status, lang);
            return (
              <tr key={v.id} className="row-link-host">
                <th scope="row" className="max-w-56 font-normal @max-xl:max-w-none">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                    <div className="flex min-w-0 flex-col">
                    <Link href={openLogHref(v.id, { view })} scroll={false} className="row-link min-w-0 truncate font-semibold" aria-label={t.row(name, f.shortDay(v.scheduledStart.day), v.staff.name)}>
                      {name}
                    </Link>
                    {v.client.uci && <span className="text-sm text-secondary">UCI {v.client.uci}</span>}
                    </div>
                  </div>
                </th>
                <td className="whitespace-nowrap tabular-nums">
                  <div className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                    <span>{f.label(f.shortDay(v.scheduledStart.day))}</span>
                    <span className="text-sm text-secondary">{f.clockRange(from.time, to.time)}</span>
                  </div>
                </td>
                <td className="w-full max-w-0 min-w-56 @max-xl:basis-full @max-xl:max-w-none">
                  <ServiceDone visit={v} words={words} f={f} />
                </td>
                <td className="whitespace-nowrap">{v.staff.name}</td>
                <td>
                  <div className="flex flex-col items-start gap-0.5">
                    <StateLabel text={state.text} tone={state.tone} />
                    <Why v={v} view={view} />
                  </div>
                </td>
                {waiting && (
                  <td data-label={t.waitingHead} className="whitespace-nowrap text-end tabular-nums text-secondary">
                    {t.waited(daysWaiting(waitingSince(v, v.last), today))}
                  </td>
                )}
                <td className="w-8 @max-xl:hidden">
                  <ChevronRight aria-hidden className="size-4 text-secondary" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {searching && found?.list && found.list.total > shown.length && <p className="px-(--card-edge) py-4 text-sm text-secondary">{t.firstMatches(shown.length, found.list.total)}</p>}
    </Card>
  );
}

/** APPR-02: under the badge, why it waits: the first check that failed, or what was asked when it was sent back. */
function Why({ v, view }: { v: ApprovalItem; view: ApprovalView }) {
  const { lang, t: words } = useWords();
  if (view !== "review" && view !== "sent_back") return null;
  const [first, ...rest] = v.flags;
  const text = v.last && v.last.decision !== "auto_approved" && v.last.comment ? v.last.comment : first ? flagReason(first, lang) + (rest.length ? words.visits.approvals.andMore(rest.length) : "") : null;
  return text ? <span className="line-clamp-2 w-48 text-sm @max-xl:w-auto text-secondary">{text}</span> : null;
}
