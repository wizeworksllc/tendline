import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert, AlertContent, AlertTitle, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { APPROVAL_LIST_QUERY, APPROVAL_VIEWS, CLIENT_SERVICES, SERVICE_LOG_PAGE } from "@tendline/contracts";
import { AlertTriangle, ClipboardCheck } from "@tendline/ui/icons";
import { AddLogLink } from "@/components/add-log-link";
import { SetUp } from "@/components/settings/set-up";
import { IndexList } from "@/components/index-parts";
import { PageHeader } from "@tendline/ui/page-header";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { LOGS, openLogHref } from "@/lib/service-logs";
import { readerToday } from "@/lib/zone";
import { visitOptions } from "@/app/visits/data";
import { AddLog } from "./add-log";
import { ApprovalFilters, ApprovalSearch, ApprovalsTable } from "./approvals-table";
import { listApprovals, type ApprovalFilters as Filters } from "./data";
import { OpenLog } from "./open-log";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.approvals.title };
}

/**
 * D-146, APPR-02, APPR-04: every visit's service log. Everyone starts on all of them, the newest first;
 * To review is what waits for the reader, the longest wait first. A log opens in a panel over the list (D-148):
 * `?open=` and `?add=` hold the one opened by its own address, ids only. The bar at the
 * top counts the visits that happened and have no submitted log, since nothing of theirs can be billed.
 */
export default async function ServiceLogsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  if (!can.see.visits) notFound();
  const f: Filters = Object.fromEntries(APPROVAL_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  // Links from before each log had its own address.
  if (raw.visit && UUID.test(raw.visit)) redirect(openLogHref(raw.visit, { ...(f.view ? { view: f.view } : {}), listed: true }));
  const start = "all";
  const view = APPROVAL_VIEWS.find((v) => v === f.view) ?? start;
  const [{ items, counts, ownWaiting, page, total }, options, { t: words, terms }, today] = await Promise.all([listApprovals({ ...f, view }), visitOptions(), getWords(), readerToday()]);
  const t = words.visits.approvals;
  const w = words.serviceLogs;

  const href = (changes: Partial<Filters>) => {
    const q = new URLSearchParams(Object.entries({ ...f, ...changes }).filter(([, v]) => v) as [string, string][]);
    return `${LOGS}${q.size ? `?${q}` : ""}`;
  };
  const narrowed = !!(f.staff || f.service);
  const toolbar = (
    <ApprovalFilters
      start={start}
      statuses={APPROVAL_VIEWS.map((v) => ({ value: v, label: terms.approvalView[v], count: counts[v] }))}
      services={CLIENT_SERVICES.map((s) => ({ value: s, label: terms.serviceLong[s] }))}
      staff={options.staff}
    />
  );

  return (
    <ApprovalSearch>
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

        {counts.todo > 0 && view !== "todo" && (
          <Alert color="warning" variant="soft">
            <AlertTriangle aria-hidden />
            <AlertContent>
              <AlertTitle>
                {w.missing(counts.todo)} <span className="font-normal">{w.missingText(counts.todo)}</span>
              </AlertTitle>
            </AlertContent>
            <Link href={href({ view: "todo", page: undefined })} className="btn btn-sm max-sm:min-h-11">{w.showThem}</Link>
          </Alert>
        )}

        <IndexList toolbar={toolbar}>
          {items.length ? (
            <>
              <ApprovalsTable items={items} view={view} staff={f.staff} service={f.service} today={today} />
              {view === "all" && <Pager page={page} pageSize={SERVICE_LOG_PAGE} total={total} always />}
            </>
          ) : (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<ClipboardCheck aria-hidden />}
                  title={f.staff ? t.nothingForConsultant : view === "review" ? t.caughtUp : words.visits.visits.emptyView(terms.approvalView[view])}
                  description={view === "review" && !narrowed && ownWaiting ? t.ownWaiting(ownWaiting) : terms.approvalViewEmpty[view]}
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
        </IndexList>
        {view === "review" && items.length > 0 && counts.auto > 0 && (
          <p className="text-sm text-secondary">
            {t.autoMore(counts.auto)}{" "}
            <Link href={href({ view: "auto", page: undefined })} className="link link-primary font-semibold">{t.viewThem}</Link>
          </p>
        )}
      </div>
      {raw.open && UUID.test(raw.open) && <OpenLog id={raw.open} view={f.view} back={href({})} />}
      {!raw.open && raw.add !== undefined && <AddLog asked={Object.fromEntries(new URLSearchParams(raw.add))} back={href({})} />}
    </ApprovalSearch>
  );
}
