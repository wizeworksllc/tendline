"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CLIENT_SERVICES, VISIT_PAGE_VIEWS, visitPageSorts, visitPageStart, type ApprovalSort, type ServiceLogAttention, type UsageMonth, type VisitPage, type VisitPageView, type VisitSummary } from "@tendline/contracts";
import { listPageWords, usageWords } from "@tendline/i18n";
import { Download, MapPin } from "@tendline/ui/icons";
import { ListFoot, type SortColumn } from "@tendline/ui/list-page";
import { ServiceLogBar, ServiceLogNotices } from "@tendline/ui/service-log-list";
import { UsageList, UsageTiles, type UsageApp } from "@tendline/ui/usage";
import { findServiceLogPeople } from "@/app/visits/log-actions";
import { VisitViews } from "@/app/visits/views";
import { useWords } from "@/components/lang";
import { usePageAddress } from "@/components/page-behind";
import { PersonAvatar } from "@/components/person-avatar";
import { fullName } from "@/lib/clients";
import { LOGS, openLogHref } from "@/lib/service-logs";
import { openUsageHref } from "@/lib/usage";

export function useUsageApp(): UsageApp {
  const { lang, f } = useWords();
  const router = useRouter();
  const { path, params } = usePageAddress();
  // The Day view sorts and pages its own rows; every other place is the List.
  return { path: path === "/visits" ? path : LOGS, params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), turn: (href) => router.push(href), link: Link, words: usageWords(lang), listWords: listPageWords(lang).list, f };
}

/** D-155: the columns the office sorts service logs by. */
export function useLogColumns(): Record<ApprovalSort, SortColumn<ApprovalSort>> {
  const { lang, t } = useWords();
  const w = t.visits.approvals;
  return {
    client: { key: "client", label: w.client, holds: "text" },
    visit: { key: "visit", label: t.visits.page.when, holds: "date" },
    service: { key: "service", label: t.serviceLogs.serviceDone, short: usageWords(lang).service, holds: "text" },
    staff: { key: "staff", label: w.consultant, holds: "text" },
    status: { key: "status", label: listPageWords(lang).record.state, holds: "status" },
    waiting: { key: "waiting", label: w.waitingHead, holds: "wait" },
  };
}

/** D-155: the pages of the logs, and how many a page has. */
export function LogsFoot({ page, total }: { page: number; total: number }) {
  const app = useUsageApp();
  return <ListFoot page={page} total={total} at={app} turn={app.turn} words={app.listWords} />;
}

/** D-154: the top of Service logs: the one place to filter, then the month's numbers. The shared parts with this app's router and words. */
export function LogsTop({ usage, list, attention, staff, view, exportHref }: { usage: UsageMonth; list: Pick<VisitPage, "counts" | "total" | "client" | "regions">; attention: ServiceLogAttention; staff: { id: string; name: string }[]; view: VisitPageView; exportHref: string | null }) {
  const app = useUsageApp();
  const month = app.params.get("month");
  const columns = useLogColumns();
  const { lang, t, terms } = useWords();
  const w = t.visits.approvals;
  const waiting = (key: "todo" | "sent_back") => attention.groups.find((g) => g.key === key)?.ids.length ?? 0;
  // A quick pick is every one of them: in any month, for anyone.
  const every = (view: string) => ({ show: "", result: "", who: "", service: "", staff: "", client: "", region: "", month: "all", view });
  return (
    <>
      <ServiceLogBar
        usage={usage}
        app={app}
        words={listPageWords(lang)}
        status={{ label: t.serviceLogs.statusHead, options: VISIT_PAGE_VIEWS.map((v) => ({ value: v, label: terms.visitPageView[v], count: list.counts[v] })) }}
        services={CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))}
        consultants={{ label: w.consultant, all: w.allConsultants, options: staff.map((s) => ({ value: s.id, label: s.name, detail: w.consultant })) }}
        sorts={{ columns: visitPageSorts(view).map((k) => columns[k]), start: visitPageStart(view) }}
        quick={[
          { label: `${terms.visitPageView.review} (${attention.review})`, changes: every("review") },
          { label: `${terms.visitPageView.todo} (${waiting("todo")})`, changes: every("todo") },
        ]}
        client={list.client}
        total={list.total}
        name={fullName}
        uci={true}
        find={findServiceLogPeople}
        more={list.regions.length > 1 ? [{ key: "region", label: t.visits.visits.region, icon: MapPin, options: [{ value: "", label: t.visits.visits.allRegions }, ...list.regions.map((r) => ({ value: r, label: r }))] }] : []}
        foot={exportHref ? (
          <a href={exportHref} className="btn w-full" download>
            <Download aria-hidden />
            {t.common.export}
          </a>
        ) : undefined}
      >
        <VisitViews current="list" day={month && month !== "all" ? `${month}-01` : undefined} />
      </ServiceLogBar>
      {/* Sent back has its own status in the office, so its hours open there when nothing else is left to submit. */}
      <UsageTiles usage={usage} app={app} name={fullName} logs={{ submit: list.counts.todo ? "todo" : list.counts.sent_back ? "sent_back" : null, review: list.counts.review ? "review" : null }} />
    </>
  );
}

/** D-154: what needs a look, in the pill over the page. */
export function LogNotices({ attention }: { attention: ServiceLogAttention }) {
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
      name={fullName}
      place={place}
      openHref={(id) => openLogHref(id)}
      listHref={{ todo: `${LOGS}?view=todo&month=all`, sent_back: `${LOGS}?view=sent_back&month=all` }}
      consultant={true}
    />
  );
}

/** VISIT-31: Service logs showing usage. */
export function UsageView({ usage }: { usage: UsageMonth }) {
  return <UsageList usage={usage} app={useUsageApp()} links={{ open: (id) => openUsageHref(id, usage.month), name: fullName, avatar: (name) => <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />, uci: true }} />;
}
