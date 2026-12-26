"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SERVICE_LOG_OWED_GROUPS, SERVICE_LOG_VIEWS, CLIENT_SERVICES, type MyServiceLogs, type ServiceLogAttention, type UsageMonth, type VisitSummary } from "@tendline/contracts";
import { listPageWords, usageWords } from "@tendline/i18n";
import { ServiceLogBar, ServiceLogNotices } from "@tendline/ui/service-log-list";
import { UsageList, UsageStrip, type UsageApp } from "@tendline/ui/usage";
import { findMyLogPeople } from "@/app/service-logs/actions";
import { useWords } from "@/components/lang";
import { usePageAddress } from "@/components/page-behind";
import { clientName } from "@/lib/format";
import { openLogHref } from "@/lib/service-logs";
import { openUsageHref } from "@/lib/usage";

function useUsageApp(): UsageApp {
  const { lang, f } = useWords();
  const router = useRouter();
  const { params } = usePageAddress();
  return { path: "/service-logs", params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), link: Link, words: usageWords(lang), f };
}

/** D-154: the top of Service logs: the one place to filter, then the month's numbers. The shared parts with this app's router and words. */
export function LogsTop({ usage, list, attention }: { usage: UsageMonth; list: Pick<MyServiceLogs, "counts" | "total" | "client">; attention: ServiceLogAttention }) {
  const app = useUsageApp();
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
      <UsageStrip usage={usage} app={app} />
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
  return <UsageList usage={usage} app={useUsageApp()} links={{ open: (id) => openUsageHref(id, usage.month), name: clientName, uci: false }} />;
}
