"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MY_LOG_SORT_START, MY_LOG_SORTS, SERVICE_LOG_OWED_GROUPS, SERVICE_LOG_VIEWS, CLIENT_SERVICES, type MyLogSort, type MyServiceLogs, type ServiceLogAttention, type UsageMonth, type VisitSummary } from "@tendline/contracts";
import { listPageWords, usageWords } from "@tendline/i18n";
import { ListFoot, type SortColumn } from "@tendline/ui/list-page";
import { ServiceLogBar, ServiceLogNotices } from "@tendline/ui/service-log-list";
import { UsageList, UsageTiles, type UsageApp } from "@tendline/ui/usage";
import { findMyLogPeople } from "@/app/service-logs/actions";
import { useWords } from "@/components/lang";
import { usePageAddress } from "@/components/page-behind";
import { PersonAvatar } from "@/components/person-avatar";
import { clientName } from "@/lib/format";
import { openLogHref } from "@/lib/service-logs";
import { openUsageHref } from "@/lib/usage";

export function useUsageApp(): UsageApp {
  const { lang, f } = useWords();
  const router = useRouter();
  const { params } = usePageAddress();
  return { path: "/service-logs", params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, words: usageWords(lang), listWords: listPageWords(lang).list, f };
}

/** D-155: the columns the person sorts their service logs by. */
export function useLogColumns(): Record<MyLogSort, SortColumn<MyLogSort>> {
  const { lang, t } = useWords();
  const w = t.serviceLogs;
  return {
    client: { key: "client", label: w.individual, holds: "text" },
    visit: { key: "visit", label: w.visit, holds: "date" },
    service: { key: "service", label: w.serviceDone, short: usageWords(lang).service, holds: "text" },
    status: { key: "status", label: w.status, holds: "status" },
  };
}

/** D-155: the pages of the logs, and how many a page has. */
export function LogsFoot({ page, total }: { page: number; total: number }) {
  const app = useUsageApp();
  return <ListFoot page={page} total={total} at={app} turn={app.turn} words={app.listWords} />;
}

/** D-154: the top of Service logs: the one place to filter, then the month's numbers. The shared parts with this app's router and words. */
export function LogsTop({ usage, list, attention }: { usage: UsageMonth; list: Pick<MyServiceLogs, "view" | "counts" | "total" | "client">; attention: ServiceLogAttention }) {
  const app = useUsageApp();
  const columns = useLogColumns();
  const { lang, t, terms } = useWords();
  const w = t.serviceLogs;
  const { counts } = list;
  const count = { all: counts.all, todo: SERVICE_LOG_OWED_GROUPS.reduce((n, g) => n + counts[g], 0), review: counts.review, approved: counts.approved };
  const owed = attention.groups.reduce((n, g) => n + g.ids.length, 0);
  // A quick pick is every one of them: in any month, for anyone.
  const every = (view: string) => ({ show: "", result: "", who: "", service: "", staff: "", client: "", month: "all", view });
  return (
    <>
      <ServiceLogBar
        usage={usage}
        app={app}
        words={listPageWords(lang)}
        status={{ label: w.views, options: SERVICE_LOG_VIEWS.map((v) => ({ value: v, label: w.view[v], count: count[v] })) }}
        services={CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))}
        sorts={{ columns: MY_LOG_SORTS.map((k) => columns[k]), start: MY_LOG_SORT_START[list.view] }}
        quick={[
          { label: `${w.view.todo} (${owed})`, changes: every("todo") },
          { label: `${w.view.review} (${attention.review})`, changes: every("review") },
        ]}
        client={list.client}
        total={list.total}
        name={clientName}
        uci={false}
        find={findMyLogPeople}
      />
      <UsageTiles usage={usage} app={app} name={clientName} logs={{ submit: count.todo ? "todo" : null, review: count.review ? "review" : null }} />
    </>
  );
}

/** D-154: what needs a look, in the pill over the page. */
export function LogNotices({ attention, person }: { attention: ServiceLogAttention; person: string }) {
  const { lang, terms, f } = useWords();
  const place = (v: VisitSummary) => {
    const at = v.serviceLogLocation;
    return at ? (at.facility?.name ?? [terms.serviceLogPlace[at.place], at.detail].filter(Boolean).join(", ")) : terms.visitLocation[v.location];
  };
  return (
    <ServiceLogNotices
      attention={attention}
      person={person}
      words={listPageWords(lang)}
      f={f}
      link={Link}
      name={clientName}
      place={place}
      openHref={(id) => openLogHref(id)}
      listHref={{ todo: "/service-logs?view=todo&month=all", sent_back: "/service-logs?view=todo&month=all" }}
      consultant={false}
    />
  );
}

/** VISIT-31: Service logs showing usage. */
export function UsageView({ usage }: { usage: UsageMonth }) {
  return <UsageList usage={usage} app={useUsageApp()} links={{ open: (id) => openUsageHref(id, usage.month), name: clientName, avatar: (name) => <PersonAvatar name={name} size="sm" label={false} className="flex-none @max-lg:hidden" />, uci: false }} />;
}
