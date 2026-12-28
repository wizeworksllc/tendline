import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSize, VISIT_PAGE_QUERY, VISIT_PAGE_VIEWS, type VisitPageQuery } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { Download, MapPin } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { PageHeader } from "@tendline/ui/page-header";
import { LogNotices, LogsFoot, LogsTop, UsageView } from "@/components/service-logs/usage";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { LOGS, openLogHref } from "@/lib/service-logs";
import { readerToday } from "@/lib/zone";
import { AddVisitLink } from "../../add-visit-link";
import { visitOptions } from "../../data";
import { LateVisits } from "../../late-visits";
import { getAttention, getUsage, listVisitPage } from "../../log-data";
import { VisitRows } from "./visits-list";

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.visits.title };
}

/**
 * D-169, VISIT-35: the visits, from booked to billed. A visit and its service log are one record, so this is the one
 * list of both. The search bar is the only place to filter (D-154), and it changes the month's hours (VISIT-31) and the
 * list. It starts on this month, the newest first; In review is what waits for the reader, the longest wait first
 * (APPR-02). A visit opens in a panel beside the list. What needs a look is in the pill over the page.
 */
export default async function VisitsListPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can] = await Promise.all([searchParams, rights()]);
  if (!can.see.visits) notFound();
  const f: VisitPageQuery = Object.fromEntries(VISIT_PAGE_QUERY.map((k) => [k, raw[k] || undefined]));
  // Links from before each visit had its own address.
  const asked = raw.open ?? raw.visit;
  if (asked && UUID.test(asked)) redirect(openLogHref(asked, { view: f.view }));
  const view = VISIT_PAGE_VIEWS.find((v) => v === f.view) ?? "all";
  const showUsage = raw.show === "usage";
  const today = await readerToday();
  const month = raw.month && MONTH.test(raw.month) ? raw.month : undefined;
  const query: VisitPageQuery = { ...f, view, month: raw.month === "all" ? undefined : (month ?? today.slice(0, 7)) };
  const [list, options, { t: words, terms, f: format, lang }, usage, attention] = await Promise.all([
    listVisitPage({ ...query, size: String(listSize(f.size)) }),
    visitOptions(),
    getWords(),
    getUsage(month),
    getAttention(),
  ]);
  const { items, counts, ownWaiting, page, total } = list;
  const t = words.visits.approvals;
  const p = words.visits.page;
  const href = (changes: VisitPageQuery) => {
    const q = new URLSearchParams(Object.entries({ ...f, ...changes }).filter(([, v]) => v) as [string, string][]);
    return `${LOGS}${q.size ? `?${q}` : ""}`;
  };
  const narrowed = !!(f.staff || f.service || f.client || f.who || f.region);
  const exportHref = !showUsage && total > 0 ? `/visits/list/export?${new URLSearchParams(Object.entries({ ...query, page: undefined, size: undefined }).filter(([, v]) => v) as [string, string][])}` : null;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={words.visits.visits.title}
        description={p.lede}
        actions={
          <>
            <SetUp page="visits" />
            {exportHref && (
              <a href={exportHref} className="btn max-sm:hidden" download>
                <Download aria-hidden />
                {words.common.export}
              </a>
            )}
            <AddVisitLink start={{ staff: f.staff, from: "list" }} />
          </>
        }
      />

      <LogsTop usage={usage} list={list} attention={attention} staff={options.staff} view={view} exportHref={exportHref} />

      {showUsage ? (
        <UsageView usage={usage} />
      ) : (
        <IndexList>
          {items.length ? (
            <>
              <VisitRows items={items} view={view} today={today} />
              <LogsFoot page={page} total={total} />
            </>
          ) : (
            <Card>
              <CardBody>
                <EmptyState
                  icon={<MapPin aria-hidden />}
                  title={f.staff ? t.nothingForConsultant : view === "review" && !narrowed ? t.caughtUp : view !== "all" ? words.visits.visits.emptyView(terms.visitPageView[view]) : raw.month !== "all" ? p.noneIn(format.month(usage.month)) : words.visits.visits.emptyView(terms.visitPageView.all)}
                  description={view === "review" && !narrowed && ownWaiting ? t.ownWaiting(ownWaiting) : view === "all" && raw.month !== "all" ? listPageWords(lang).logs.noneInText : terms.visitPageViewEmpty[view]}
                  actions={
                    f.staff ? (
                      <Link href={href({ staff: undefined, page: undefined })} className="btn">{t.showAllConsultants}</Link>
                    ) : view === "review" && counts.auto ? (
                      <Link href={href({ view: "auto", page: undefined })} className="btn">{t.spotCheck}</Link>
                    ) : view !== "all" ? (
                      <Link href={href({ view: undefined, page: undefined })} className="btn">{words.visits.visits.showAll}</Link>
                    ) : undefined
                  }
                />
              </CardBody>
            </Card>
          )}
        </IndexList>
      )}
      {!showUsage && view === "review" && items.length > 0 && counts.auto > 0 && (
        <p className="text-sm text-secondary">
          {t.autoMore(counts.auto)}{" "}
          <Link href={href({ view: "auto", page: undefined })} className="link link-primary font-semibold">{t.viewThem}</Link>
        </p>
      )}
      <LogNotices attention={attention} />
      <LateVisits today={today} fullNames />
    </div>
  );
}
