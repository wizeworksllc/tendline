"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState } from "react";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import type { ApprovalItem, ApprovalList, ApprovalView } from "@tendline/contracts";
import { AlertTriangle, ArrowDown } from "@tendline/ui/icons";
import { IndexFilters } from "@/components/index-filters";
import { StateLabel, type Tone } from "@/components/state-label";
import { clientInitials, fullName, listName } from "@/lib/clients";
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
 * APPR-02, D-131, D-144: the top of the queue's card, set out as on Tasks. Status first (it starts on Needs
 * review, each with its count), then Filters, which holds the consultant, then the search box in the rest of the
 * row. A change of either filter closes the visit in the panel, since it may not be in the new list. The words
 * typed stay in the browser.
 */
export function ApprovalFilters({ statuses, staff }: { statuses: { value: string; label: string; count: number }[]; staff: { id: string; name: string }[] }) {
  const { t: words } = useWords();
  const t = words.visits.approvals;
  const [q, setQ] = use(SearchContext);
  return (
    <IndexFilters
      path="/approvals"
      title={t.filtersTitle}
      fill
      filters={[
        { key: "view", label: t.status, place: "row", start: "review", resets: ["visit"], options: statuses },
        { key: "staff", label: t.consultant, place: "panel", resets: ["visit"], options: [{ value: "", label: t.allConsultants }, ...staff.map((s) => ({ value: s.id, label: s.name }))] },
      ]}
    >
      <SearchInput aria-label={t.search} placeholder={t.search} value={q} onValueChange={setQ} className="w-full" />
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
function useFound(q: string, staff: string | undefined, on: boolean): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  const words = on ? q.trim() : "";
  useEffect(() => {
    if (!words) return;
    let current = true;
    const timer = setTimeout(() => {
      findServiceLogs({ q: words, ...(staff ? { staff } : {}) }).then(
        (list) => current && setFound({ q: words, list }),
        () => current && setFound({ q: words, list: null }),
      );
    }, SEARCH_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [words, staff]);
  return found?.q === words ? found : null;
}

/**
 * APPR-02: the queue, longest waiting first. Choosing a row opens it in the panel beside the list.
 * CLIENT-01: the reader sees only visits their role may review, so a client is named in full, as on Today.
 * D-64: each row has one link, stretched over the whole row (row-link), so the row is the target;
 * keyboard and screen reader still meet one link with the row's name.
 */
export function ApprovalsTable({ items, view, selected, query, staff, today }: { items: ApprovalItem[]; view: ApprovalView; selected: string | null; query: string; staff: string | undefined; today: string }) {
  const { t: words, terms, f } = useWords();
  const t = words.visits.approvals;
  const [q] = use(SearchContext);
  const searching = view === "all" && q.trim() !== "";
  const found = useFound(q, staff, view === "all");
  const shown = searching ? (found?.list?.items ?? []) : items.filter((v) => matches(v, q));
  const href = (id: string) => `/approvals?${new URLSearchParams([...new URLSearchParams(query), ["visit", id]])}`;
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
            <th scope="col" className="hidden @3xl:table-cell">{t.service}</th>
            <th scope="col">{terms.approvalReasonHeading[view]}</th>
            {waiting && (
              <th scope="col" aria-sort="descending" className="text-end">
                <span className="inline-flex items-center gap-1" title={t.oldestFirst}>
                  {t.waitingHead}
                  <ArrowDown aria-hidden className="size-3.5" />
                </span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {shown.map((v) => {
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const current = v.id === selected;
            const name = listName(v.client);
            return (
              <tr key={v.id} aria-current={current ? "true" : undefined} className="row-link-host">
                <th scope="row" className="max-w-56 font-normal @max-xl:max-w-none">
                  {/* Stacked on a phone, the consultant shares the line with the name, so a row is three short lines. */}
                  <div className="flex min-w-0 flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                    <Link
                      href={href(v.id)}
                      scroll={false}
                      className="row-link min-w-0 truncate font-semibold"
                      aria-label={t.row(name, f.shortDay(v.scheduledStart.day), v.staff.name)}
                    >
                      {name}
                    </Link>
                    <span className="min-w-0 truncate text-sm text-secondary">{v.staff.name}</span>
                  </div>
                </th>
                <td className="whitespace-nowrap tabular-nums">
                  <div className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                    <span>{f.label(f.shortDay(v.scheduledStart.day))}</span>
                    <span className="text-sm text-secondary">{f.clockRange(from.time, to.time)}</span>
                  </div>
                </td>
                <td className="hidden @3xl:table-cell">
                  <div className="flex flex-col">
                    {/* The short name ("Crisis", "FBS"): a cut-off long name says nothing. */}
                    <span className="whitespace-nowrap">{v.service.kind ? terms.service[v.service.kind] : v.service.name}</span>
                    {v.minutes !== null && <span className="whitespace-nowrap text-sm text-secondary">{f.duration(v.minutes)}</span>}
                  </div>
                </td>
                {/* Stacked on a phone, the reason always takes its own line under the day and time (the waiting time stays beside them). */}
                <td className="w-full max-w-0 min-w-44 @max-xl:order-last @max-xl:basis-full">
                  <Reason v={v} view={view} />
                </td>
                {waiting && (
                  <td data-label={t.waitingHead} className="whitespace-nowrap text-end tabular-nums text-secondary">
                    {t.waited(daysWaiting(waitingSince(v, v.last), today))}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </Table>
      {searching && found?.list && found.list.total > shown.length && <p className="p-4 text-sm text-secondary">{t.firstMatches(shown.length, found.list.total)}</p>}
    </Card>
  );
}

/** All: what still asks for someone is marked; what is approved is done. */
const STATUS_TONE: Partial<Record<ApprovalItem["status"], Tone>> = { in_progress: "warning", submitted: "warning", sent_back: "warning", approved: "ok", billed: "ok", locked: "ok" };

function Reason({ v, view }: { v: ApprovalItem; view: ApprovalView }) {
  const { lang, t: words, terms } = useWords();
  const t = words.visits.approvals;
  if (view === "all") return <StateLabel text={v.status === "in_progress" ? t.notSubmitted : terms.visitStatus[v.status]} tone={STATUS_TONE[v.status] ?? "muted"} />;
  if (view === "auto") return <StateLabel text={t.passed} tone="ok" />;
  if (view === "sent_back") return <span className="line-clamp-2">{v.last?.comment ?? terms.approvalDecision.sent_back}</span>;
  const [first, ...rest] = v.flags;
  if (!first) {
    return v.last?.decision === "reopened" ? <span className="line-clamp-2">{terms.approvalDecision.reopened}: {v.last.comment}</span> : <span className="text-secondary">{t.passed}</span>;
  }
  return (
    <span className="flex items-start gap-2">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 flex-none text-warning" />
      <span className="line-clamp-2">
        {flagReason(first, lang)}
        {rest.length > 0 && <span className="text-secondary">{t.andMore(rest.length)}</span>}
      </span>
    </span>
  );
}
