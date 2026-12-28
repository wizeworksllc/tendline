"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CLIENT_SERVICES, MY_LOG_SORTS, MY_VISIT_VIEWS, myVisitStart, type MyVisits, type ServiceLogAttention, type UsageMonth, type VisitSummary } from "@tendline/contracts";
import { listPageWords, usageWords } from "@tendline/i18n";
import { ListFoot } from "@tendline/ui/list-page";
import { ServiceLogBar, ServiceLogNotices } from "@tendline/ui/service-log-list";
import { UsageList, UsageTiles, type UsageApp } from "@tendline/ui/usage";
import { findMyPeople } from "@/app/visits/actions";
import { useWords } from "@/components/lang";
import { usePageAddress } from "@/components/page-behind";
import { PersonAvatar } from "@/components/person-avatar";
import { clientName } from "@/lib/format";
import { logColumns, visitHref } from "@/lib/visits";
import { openUsageHref } from "@/lib/usage";

export function useUsageApp(): UsageApp {
  const { lang, f } = useWords();
  const router = useRouter();
  const { params } = usePageAddress();
  return { path: "/visits", params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, words: usageWords(lang), listWords: listPageWords(lang).list, f };
}

/** D-155: the pages of Visits, and how many a page has. */
export function VisitsFoot({ page, total }: { page: number; total: number }) {
  const app = useUsageApp();
  return <ListFoot page={page} total={total} at={app} turn={app.turn} words={app.listWords} />;
}

/** D-154, D-169: the top of Visits as a list: the one place to filter, with List, Week and Month joined on (`children`), then the month's numbers. The shared parts with this app's router and words. */
export function VisitsTop({ usage, list, attention, children }: { usage: UsageMonth; list: Pick<MyVisits, "view" | "counts" | "total" | "client">; attention: ServiceLogAttention; children: React.ReactNode }) {
  const app = useUsageApp();
  const { lang, t, terms } = useWords();
  const columns = logColumns({ lang, t });
  const w = t.serviceLogs;
  const { counts } = list;
  const owed = attention.groups.reduce((n, g) => n + g.ids.length, 0);
  // A quick pick is every one of them: in any month, for anyone.
  const every = (view: string) => ({ show: "", result: "", who: "", service: "", staff: "", client: "", month: "all", view });
  return (
    <>
      <ServiceLogBar
        usage={usage}
        app={app}
        words={listPageWords(lang)}
        status={{ label: w.views, options: MY_VISIT_VIEWS.map((v) => ({ value: v, label: terms.visitPageView[v], count: counts[v] })) }}
        services={CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))}
        sorts={{ columns: MY_LOG_SORTS.map((k) => columns[k]), start: myVisitStart(list.view) }}
        quick={[
          { label: `${terms.visitPageView.todo} (${owed})`, changes: every("todo") },
          { label: `${terms.visitPageView.review} (${attention.review})`, changes: every("review") },
        ]}
        client={list.client}
        total={list.total}
        name={clientName}
        uci={false}
        find={findMyPeople}
      >
        {children}
      </ServiceLogBar>
      <UsageTiles usage={usage} app={app} name={clientName} logs={{ submit: counts.todo ? "todo" : null, review: counts.review ? "review" : null }} />
    </>
  );
}

/** D-154: what needs a look, in the pill over the page. listHref: the list that has them all; a record's own tab on its page (D-161). */
export function LogNotices({ attention, listHref = "/visits?view=todo&month=all" }: { attention: ServiceLogAttention; listHref?: string }) {
  const { lang, terms, f } = useWords();
  const place = (v: VisitSummary) => {
    const at = v.serviceLogLocation;
    return at ? (at.facility?.name ?? [terms.serviceLogPlace[at.place], at.detail].filter(Boolean).join(", ")) : terms.visitLocation[v.location];
  };
  return (
    <ServiceLogNotices
      attention={attention}
      words={listPageWords(lang)}
      f={f}
      name={clientName}
      place={place}
      openHref={(id) => visitHref(id)}
      listHref={{ todo: listHref, sent_back: listHref }}
      consultant={false}
    />
  );
}

/** VISIT-31: Visits showing usage. */
export function UsageView({ usage }: { usage: UsageMonth }) {
  return <UsageList usage={usage} app={useUsageApp()} links={{ open: (id) => openUsageHref(id, usage.month), name: clientName, avatar: (name) => <PersonAvatar name={name} size="sm" label={false} className="flex-none @max-lg:hidden" />, uci: false }} />;
}
