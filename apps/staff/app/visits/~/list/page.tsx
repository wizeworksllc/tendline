import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { VISIT_RANGE_PAGE, VISIT_RANGE_QUERY, VISIT_VIEWS, type VisitRangeQuery } from "@tendline/contracts";
import { MapPin } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { seesAllNames } from "@/lib/clients";
import { currentUser } from "@/lib/session";
import { rangeVisits, visitOptions } from "../../data";
import { ScheduleVisitLink } from "../../schedule-button";
import { LayoutSwitch } from "../../layout-switch";
import { VisitsTable } from "../../visits-table";
import { ExportLink } from "../../export-link";
import { VisitsBar } from "../../visits-bar";
import { VisitListFilters } from "./filters";
import { RangeToolbar } from "./range-toolbar";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.list.title };
}

/**
 * VISIT-01, PAY: every visit in a period, for checking a pay period or a month, with an export.
 * D-131: the period and the Week, Day, List and Map switch keep the visits bar every view shares; the status and
 * the consultant are the list's filters, in the index row under it, not tabs.
 */
export default async function VisitsListPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitRangeQuery = Object.fromEntries(VISIT_RANGE_QUERY.map((k) => [k, raw[k] || undefined]));
  const [result, options, { t: words, terms, f: format }, me] = await Promise.all([rangeVisits(f), visitOptions(), getWords(), currentUser()]);
  const t = words.visits.list;
  const day = words.visits.visits;

  if ("error" in result) {
    return (
      <div className="flex flex-col gap-page">
        <PageHeader title={day.title} description={t.lede} />
        <PageNote color="error" role="alert">
          {result.error}. <Link href="/visits/list" className="link">{t.showThisMonth}</Link>
        </PageNote>
      </div>
    );
  }

  const { from, to, today, items, counts, totals, total, page } = result;
  const view = VISIT_VIEWS.find((v) => v === f.view) ?? "all";
  const person = options.staff.find((s) => s.id === f.staff)?.name ?? null;
  const query = (changes: Partial<VisitRangeQuery>) => {
    const next = { ...f, ...changes };
    return new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  };
  const href = (changes: Partial<VisitRangeQuery>) => {
    const q = query({ ...changes, page: undefined });
    return `/visits/list${q ? `?${q}` : ""}`;
  };
  const [first, last] = [format.dateShort(from), format.dateShort(to)];
  // The line counts the visits that stand; All also lists the cancelled ones (D-139).
  const booked = counts.all - counts.cancelled;
  const summary = booked
    ? [
        t.count(first, last, booked, person),
        counts.done ? day.done(counts.done) : "",
        view === "all" && totals.minutes ? t.delivered(format.duration(totals.minutes)) : "",
      ]
        .filter(Boolean)
        .join(" ")
    : t.none(first, last, person);
  const exportHref = `/visits/export?${query({ from, to, page: undefined })}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={day.title} description={summary} actions={
        <>
          <SetUp page="visits" />
          <ScheduleVisitLink start={{ staff: f.staff, from: "list" }} />
        </>
      } />

      <VisitsBar
        filters={<RangeToolbar from={from} to={to} today={today} />}
        exportLink={total > 0 && <ExportLink href={exportHref} label={words.common.export} />}
        layout={<LayoutSwitch current="list" dayHref="/visits" weekHref="/visits/week" listHref={href({})} />}
        oneRow="wide"
      />

      {/* D-143: the toolbar is the top of the list's card. */}
      <IndexList
        toolbar={
          <VisitListFilters
            statuses={VISIT_VIEWS.map((s) => ({ value: s, label: terms.visitView[s], count: counts[s] }))}
            staff={options.staff}
          />
        }
      >
      {items.length ? (
        <>
          <div className="@container">
            <VisitsTable visits={items} withDate fullNames={seesAllNames(me?.roles ?? [])} />
          </div>
          <p className="flex flex-wrap justify-end gap-x-4 px-4 py-3 text-sm sm:px-5" aria-label={t.totals}>
            <span><span className="text-secondary">{t.visits}</span> <span className="font-semibold tabular-nums">{format.number(total)}</span></span>
            {totals.units > 0 && <span><span className="text-secondary">{t.units}</span> <span className="font-semibold tabular-nums">{format.number(totals.units, 2)}</span></span>}
            {totals.minutes > 0 && <span><span className="text-secondary">{t.timeDelivered}</span> <span className="font-semibold tabular-nums">{format.duration(totals.minutes)}</span></span>}
          </p>
          <Pager page={page} pageSize={VISIT_RANGE_PAGE} total={total} />
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<MapPin aria-hidden />}
              title={view === "all" ? t.empty(first, last) : day.emptyView(terms.visitView[view])}
              description={view === "all" ? t.emptyText : terms.visitViewEmpty[view]}
              actions={
                view !== "all" ? (
                  <Link href={href({ view: undefined })} className="btn">{day.showAll}</Link>
                ) : f.staff ? (
                  <Link href={href({ staff: undefined })} className="btn">{day.showEveryone}</Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      )}
      </IndexList>

      <p className="max-w-prose text-sm text-secondary">
        {t.exportNote}
      </p>
    </div>
  );
}
