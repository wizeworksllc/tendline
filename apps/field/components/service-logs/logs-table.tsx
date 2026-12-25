"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState } from "react";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import { CLIENT_SERVICES, SERVICE_LOG_VIEWS, type MyServiceLogRow, type MyServiceLogs } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { findMyLogs } from "@/app/service-logs/actions";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel, statusTone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { openLogHref } from "@/lib/service-logs";
import { viewFilter } from "@/lib/usage";

/** How long typing has to pause before All is searched. */
const SEARCH_AFTER_MS = 300;

// The search box is in the card's toolbar and the table under it, so they share the words typed.
// The words stay in the browser: an individual's name never goes into the address or a log.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);
export function LogSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

/** D-131, D-148: the top of the list's card, as in the office: the status with its counts, the service, the search. */
export function LogFilters({ counts }: { counts: MyServiceLogs["counts"] }) {
  const { lang, t, terms } = useWords();
  const w = t.serviceLogs;
  const [q, setQ] = use(SearchContext);
  const count = { all: counts.all, todo: counts.sent_back + counts.late + counts.to_submit, review: counts.review, approved: counts.approved };
  return (
    <IndexFilters
      path="/service-logs"
      title={w.filtersTitle}
      filters={[
        viewFilter(lang),
        { key: "view", label: w.views, place: "row", start: "all", resets: ["page"], options: SERVICE_LOG_VIEWS.map((x) => ({ value: x, label: w.view[x], count: count[x] })) },
        { key: "service", label: w.service, place: "wide", resets: ["page"], options: [{ value: "", label: w.allServices }, ...CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))] },
      ]}
    >
      <SearchInput aria-label={w.find} placeholder={w.find} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
    </IndexFilters>
  );
}

type Found = { q: string; list: MyServiceLogs | null };

/** All comes a page at a time, so its search asks the API; the other views are here whole, and are searched here. */
function useFound(q: string, service: string | undefined, on: boolean): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  const words = on ? q.trim() : "";
  useEffect(() => {
    if (!words) return;
    let current = true;
    const timer = setTimeout(() => {
      findMyLogs({ q: words, ...(service ? { service } : {}) }).then(
        (list) => current && setFound({ q: words, list }),
        () => current && setFound({ q: words, list: null }),
      );
    }, SEARCH_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [words, service]);
  return found?.q === words ? found : null;
}

function matches({ visit: { client } }: MyServiceLogRow, q: string) {
  const s = q.trim().toLowerCase();
  return !s || [`${client.firstName} ${client.lastName}`, client.uci ?? ""].some((x) => x.toLowerCase().includes(s));
}

/**
 * VISIT-19, D-148: the person's own service logs, the same table as the
 * office's: who, when, the service and its units with what was done under
 * them, and where it stands with what comes next. A row opens the log over the
 * list (D-64). In a narrow space each row is a card.
 */
export function LogsTable({ list, service }: { list: MyServiceLogs; service: string | undefined }) {
  const { t, terms, f } = useWords();
  const w = t.serviceLogs;
  const [q] = use(SearchContext);
  const all = list.view === "all";
  const searching = all && q.trim() !== "";
  const found = useFound(q, service, all);
  const shown = searching ? (found?.list?.items ?? []) : list.items.filter((x) => matches(x, q));

  if (searching && !found?.list) {
    return (
      <Card>
        <EmptyState size="sm" role="status" title={found ? w.searchFailed : w.searching} />
      </Card>
    );
  }
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
      </Card>
    );
  }
  return (
    <Card>
      <Table size="sm" stack="2xl">
        <thead>
          <tr>
            <th scope="col">{w.individual}</th>
            <th scope="col">{w.visit}</th>
            <th scope="col">{w.serviceDone}</th>
            <th scope="col">{w.status}</th>
            <th className="@max-2xl:hidden"><span className="sr-only">{w.open}</span></th>
          </tr>
        </thead>
        <tbody>
          {shown.map((n) => {
            const v = n.visit;
            const name = clientName(v.client);
            const from = v.checkIn ?? v.scheduledStart;
            const to = v.checkOut ?? v.scheduledEnd;
            const day = f.label(f.shortDay(v.scheduledStart.day));
            return (
              <tr key={v.id} className="row-link-host @max-2xl:pe-10">
                <th scope="row" className="font-normal @max-2xl:self-start @max-2xl:flex-1 @max-2xl:basis-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} size="sm" label={false} className="flex-none @max-2xl:hidden" />
                    <Link href={openLogHref(v.id)} scroll={false} className="row-link whitespace-nowrap font-semibold" aria-label={w.row(name, f.shortDay(v.scheduledStart.day))}>
                      {name}
                    </Link>
                  </div>
                </th>
                <td className="whitespace-nowrap tabular-nums @max-2xl:order-2 @max-2xl:basis-full">
                  <div className="flex flex-col @max-2xl:flex-row @max-2xl:items-baseline @max-2xl:gap-2">
                    <span>{day}</span>
                    <span className="text-sm text-secondary">{f.clockRange(from.time, to.time)}</span>
                  </div>
                </td>
                <td className="w-full max-w-0 min-w-56 @max-2xl:order-3 @max-2xl:basis-full @max-2xl:max-w-none">
                  <div className="flex min-w-0 flex-col">
                    <span className="flex min-w-0 whitespace-pre">
                      <span className="truncate font-semibold" title={v.service.name}>{v.service.name}</span>
                      {v.units !== null && <span className="flex-none text-secondary"> · {f.units(v.units, v.service.unit)}</span>}
                    </span>
                    <span className="truncate text-sm text-secondary" title={n.servicesPerformed ?? undefined}>{n.servicesPerformed ?? w.notWritten}</span>
                  </div>
                </td>
                {/* In a card the state is beside the name (D-148). */}
                <td className="@max-2xl:order-1">
                  <div className="flex flex-col items-start gap-0.5 whitespace-nowrap @max-2xl:items-end">
                    {v.status === "in_progress" ? <StateLabel text={t.visit.notSubmitted} tone="warning" /> : <StateLabel text={terms.visitStatus[v.status]} tone={statusTone(v.status)} />}
                    <Next row={n} today={list.today} />
                  </div>
                </td>
                <td className="w-8 @max-2xl:absolute @max-2xl:end-4 @max-2xl:top-1/2 @max-2xl:-translate-y-1/2">
                  <ChevronRight aria-hidden className="size-4 text-secondary" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {searching && found?.list && found.list.total > shown.length && <p className="px-(--card-edge) py-4 text-sm text-secondary">{w.firstMatches(shown.length, found.list.total)}</p>}
    </Card>
  );
}

/** Under the badge: when it is due, who asked for a fix, or when it was submitted or approved. */
function Next({ row: n, today }: { row: MyServiceLogRow; today: string }) {
  const { t, f } = useWords();
  const w = t.serviceLogs;
  if (n.group === "late" && n.dueAt) return <span className="text-sm font-semibold text-error">{w.wasDue(f.dayTime(n.dueAt, today))}</span>;
  const text =
    n.group === "sent_back"
      ? w.asked(n.sentBack?.by?.name.split(" ")[0] ?? f.label(w.office))
      : n.group === "to_submit"
        ? n.dueAt && w.submitBy(f.dayTime(n.dueAt, today))
        : n.group === "review"
          ? n.submittedAt && w.submitted(f.monthDay(n.submittedAt.day))
          : n.approvedAt && w.approved(f.monthDay(n.approvedAt.day));
  return text ? <span className="text-sm text-secondary">{text}</span> : null;
}
