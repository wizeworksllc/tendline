import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { APPROVAL_LIST_QUERY, APPROVAL_VIEWS, SERVICE_LOG_PAGE } from "@tendline/contracts";
import { ClipboardCheck } from "@tendline/ui/icons";
import { listPageWords } from "@tendline/i18n";
import { AddLogLink } from "@/components/add-log-link";
import { SetUp } from "@/components/settings/set-up";
import { IndexList } from "@/components/index-parts";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { LOGS, openLogHref } from "@/lib/service-logs";
import { readerToday } from "@/lib/zone";
import { currentUser } from "@/lib/session";
import { LogNotices, LogsTop, UsageView } from "@/components/service-logs/usage";
import { visitOptions } from "@/app/visits/data";
import { ApprovalsTable } from "./approvals-table";
import { getAttention, getUsage, listApprovals, type ApprovalFilters as Filters } from "./data";

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.approvals.title };
}

/**
 * D-154: one search bar is the only place to filter, and it changes the month's numbers (VISIT-31) and the list. What
 * needs a look is in the pill over the page: the visits that happened and have no submitted log, since nothing of
 * theirs can be billed, and the ones sent back. The page starts on this month; All months has every log.
 *
 * D-146, APPR-02, APPR-04: every visit's service log. Everyone starts on all of them, the newest first;
 * To review is what waits for the reader, the longest wait first. A log opens in a panel beside the list (D-152).
 */
export default async function ServiceLogsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  if (!can.see.visits) notFound();
  const f: Filters = Object.fromEntries(APPROVAL_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  // Links from before each log had its own address.
  const asked = raw.open ?? raw.visit;
  if (asked && UUID.test(asked)) redirect(openLogHref(asked, { view: f.view }));
  const view = APPROVAL_VIEWS.find((v) => v === f.view) ?? "all";
  const showUsage = raw.show === "usage";
  const today = await readerToday();
  const month = raw.month && MONTH.test(raw.month) ? raw.month : undefined;
  const [list, options, { t: words, terms, f: format, lang }, usage, attention, user] = await Promise.all([
    listApprovals({ ...f, view, month: raw.month === "all" ? undefined : (month ?? today.slice(0, 7)) }),
    visitOptions(),
    getWords(),
    getUsage(month),
    getAttention(),
    currentUser(),
  ]);
  const { items, counts, ownWaiting, page, total } = list;
  const t = words.visits.approvals;
  const w = words.serviceLogs;
  const l = listPageWords(lang).logs;

  const href = (changes: Partial<Filters>) => {
    const q = new URLSearchParams(Object.entries({ ...f, ...changes }).filter(([, v]) => v) as [string, string][]);
    return `${LOGS}${q.size ? `?${q}` : ""}`;
  };
  const narrowed = !!(f.staff || f.service || f.client);

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={w.lede}
        actions={
          <>
            <SetUp page="serviceLogs" />
            <AddLogLink />
          </>
        }
      />

      <LogsTop usage={usage} list={list} attention={attention} staff={options.staff} />

      {showUsage ? <UsageView usage={usage} /> : <IndexList>
        {items.length ? (
          <>
            <ApprovalsTable items={items} view={view} today={today} />
            {view === "all" && <Pager page={page} pageSize={SERVICE_LOG_PAGE} total={total} always />}
          </>
        ) : (
          <Card>
            <CardBody>
              <EmptyState
                icon={<ClipboardCheck aria-hidden />}
                title={raw.month !== "all" ? l.noneIn(format.month(usage.month)) : f.staff ? t.nothingForConsultant : view === "review" && !narrowed ? t.caughtUp : words.visits.visits.emptyView(terms.approvalView[view])}
                description={view === "review" && !narrowed && ownWaiting ? t.ownWaiting(ownWaiting) : raw.month !== "all" ? l.noneInText : terms.approvalViewEmpty[view]}
                actions={
                  f.staff ? (
                    <Link href={href({ staff: undefined, page: undefined })} className="btn">{t.showAllConsultants}</Link>
                  ) : view === "review" && counts.auto ? (
                    <Link href={href({ view: "auto", page: undefined })} className="btn">{t.spotCheck}</Link>
                  ) : undefined
                }
              />
            </CardBody>
          </Card>
        )}
      </IndexList>}
      {!showUsage && view === "review" && items.length > 0 && counts.auto > 0 && (
        <p className="text-sm text-secondary">
          {t.autoMore(counts.auto)}{" "}
          <Link href={href({ view: "auto", page: undefined })} className="link link-primary font-semibold">{t.viewThem}</Link>
        </p>
      )}
      <LogNotices attention={attention} person={user?.id ?? ""} />
    </div>
  );
}
