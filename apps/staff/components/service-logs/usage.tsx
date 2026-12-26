"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { APPROVAL_VIEWS, CLIENT_SERVICES, type ApprovalList, type ServiceLogAttention, type UsageMonth, type VisitSummary } from "@tendline/contracts";
import { listPageWords, usageWords } from "@tendline/i18n";
import { ServiceLogBar, ServiceLogNotices } from "@tendline/ui/service-log-list";
import { UsageList, UsageStrip, type UsageApp } from "@tendline/ui/usage";
import { findServiceLogPeople } from "@/app/approvals/actions";
import { useWords } from "@/components/lang";
import { usePageAddress } from "@/components/page-behind";
import { fullName } from "@/lib/clients";
import { openLogHref } from "@/lib/service-logs";
import { openUsageHref } from "@/lib/usage";

function useUsageApp(): UsageApp {
  const { lang, f } = useWords();
  const router = useRouter();
  const { params } = usePageAddress();
  return { path: "/approvals", params: new URLSearchParams(params), navigate: (href) => router.replace(href, { scroll: false }), link: Link, words: usageWords(lang), f };
}

/** D-154: the top of Service logs: the one place to filter, then the month's numbers. The shared parts with this app's router and words. */
export function LogsTop({ usage, list, attention, staff }: { usage: UsageMonth; list: Pick<ApprovalList, "counts" | "total" | "client">; attention: ServiceLogAttention; staff: { id: string; name: string }[] }) {
  const app = useUsageApp();
  const { lang, t, terms } = useWords();
  const w = t.visits.approvals;
  const waiting = (key: "todo" | "sent_back") => attention.groups.find((g) => g.key === key)?.ids.length ?? 0;
  // A quick pick is every one of them: in any month, for anyone.
  const every = (view: string) => ({ show: "", result: "", who: "", service: "", staff: "", client: "", month: "all", view });
  return (
    <>
      <ServiceLogBar
        usage={usage}
        app={app}
        words={listPageWords(lang)}
        status={{ label: t.serviceLogs.statusHead, options: APPROVAL_VIEWS.map((v) => ({ value: v, label: terms.approvalView[v], count: list.counts[v] })) }}
        services={CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))}
        consultants={{ label: w.consultant, all: w.allConsultants, options: staff.map((s) => ({ value: s.id, label: s.name, detail: w.consultant })) }}
        quick={[
          { label: `${terms.approvalView.review} (${attention.review})`, changes: every("review") },
          { label: `${terms.approvalView.todo} (${waiting("todo")})`, changes: every("todo") },
        ]}
        client={list.client}
        total={list.total}
        name={fullName}
        uci={true}
        find={findServiceLogPeople}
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
      name={fullName}
      place={place}
      openHref={(id) => openLogHref(id)}
      listHref={{ todo: "/approvals?view=todo&month=all", sent_back: "/approvals?view=sent_back&month=all" }}
      consultant={true}
    />
  );
}

/** VISIT-31: Service logs showing usage. */
export function UsageView({ usage }: { usage: UsageMonth }) {
  return <UsageList usage={usage} app={useUsageApp()} links={{ open: (id) => openUsageHref(id, usage.month), name: fullName, uci: true }} />;
}
