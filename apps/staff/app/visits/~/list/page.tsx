import { PageNote } from "@tendline/ui/page-note";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { VISIT_RANGE_QUERY, VISIT_SORT_START, VISIT_VIEWS, type VisitRangeQuery } from "@tendline/contracts";
import { Download, MapPin } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { PageAlerts } from "@tendline/ui/alerts";
import { IndexList } from "@tendline/ui/index-parts";
import { IndexFilters, ListFoot, ViewMenu } from "@/components/list-parts";
import { readerToday } from "@/lib/zone";
import { shiftDay } from "@/lib/visits";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { clientInitials, fullName, seesAllNames } from "@/lib/clients";
import { currentUser } from "@/lib/session";
import { rangeVisits, visitOptions } from "../../data";
import { ScheduleVisitLink } from "../../schedule-button";
import { visitColumns, visitPeriod, weekOf } from "./filters";
import { VisitListTable } from "./visit-list-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.list.title };
}

/**
 * VISIT-01, PAY: every visit in a period, for checking a pay period or a month, with an export.
 * D-131, D-159, the index page standard: the dates, the status, the consultant and the other views of the visits are all
 * in the search bar. It starts on this week.
 */
export default async function VisitsListPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const now = await readerToday();
  const f: VisitRangeQuery = Object.fromEntries(VISIT_RANGE_QUERY.map((k) => [k, raw[k] || undefined]));
  const days = f.from || f.to ? {} : weekOf(now);
  const [result, missed, options, { lang, t: words, terms, f: format }, me] = await Promise.all([
    rangeVisits({ ...f, ...days }),
    // The pill: booked visits whose time passed with no check-in, whatever the list shows.
    rangeVisits({ from: shiftDay(now, -30), to: now, view: "attention", size: "100" }),
    visitOptions(),
    getWords(),
    currentUser(),
  ]);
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

  const { from, to, today, regions, items, counts, totals, total, page } = result;
  const fullNames = seesAllNames(me?.roles ?? []);
  const late = "error" in missed ? [] : missed.items.filter((v) => v.late);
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
    <div className="flex flex-col gap-page">
      <PageHeader title={day.title} description={summary} actions={
        <>
          <SetUp page="visits" />
          {total > 0 && (
            <a href={exportHref} className="btn max-sm:hidden" download>
              <Download aria-hidden />
              {words.common.export}
            </a>
          )}
          <ScheduleVisitLink start={{ staff: f.staff, from: "list" }} />
        </>
      } />

      <PageAlerts
        name="visits"
        groups={[
          {
            key: "late",
            title: t.lateTitle(late.length),
            short: t.lateShort(late.length),
            text: t.lateText,
            tone: "warning",
            ids: late.map((v) => v.id),
            items: late.slice(0, 10).map((v) => ({
              id: v.id,
              title: fullNames ? fullName(v.client) : clientInitials(v.client),
              text: `${format.label(format.shortDay(v.scheduledStart.day))}, ${format.clockRange(v.scheduledStart.time, v.scheduledEnd.time)}`,
              aside: v.staff.name,
              facts: [
                { label: words.visits.table.service, value: v.service.name },
                { label: words.visits.table.checkedIn, value: words.visits.table.notYet, warn: true },
                ...(v.staff.phone ? [{ label: v.staff.name, value: v.staff.phone }] : []),
              ],
              act: { label: words.shared.index.open, href: `/visits/${v.id}` },
            })),
            list: { href: `/visits/list?${new URLSearchParams({ from: shiftDay(now, -30), to: now, view: "attention" })}`, label: t.lateList },
            over: true,
          },
        ]}
      />

      <IndexList
        toolbar={
          <IndexFilters
            period={visitPeriod({ from, to }, today, t, lang, format.dateShort)}
            filters={[
              { key: "view", label: day.shown, icon: "status", start: "all", options: VISIT_VIEWS.map((s) => ({ value: s, label: terms.visitView[s], count: counts[s] })) },
              { key: "staff", label: day.consultant, icon: "staff", options: [{ value: "", label: words.common.everyone }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))] },
              ...(regions.length > 1 ? [{ key: "region", label: words.people.directory.region, icon: "place" as const, options: [{ value: "", label: words.people.directory.allRegions }, ...regions.map((r) => ({ value: r, label: r }))] }] : []),
            ]}
            sorts={{ columns: Object.values(visitColumns(words)), start: VISIT_SORT_START }}
            find="findFilter"
            exportHref={total > 0 ? exportHref : null}
          >
            <ViewMenu
              label={day.layout.label}
              value={day.layout.list}
              options={[
                { label: day.layout.list, href: href({}), on: true },
                { label: day.layout.week, href: "/visits/week", on: false },
                { label: day.layout.day, href: "/visits", on: false },
                { label: day.layout.map, href: "/visits/map", on: false },
              ]}
            />
          </IndexFilters>
        }
      >
      {items.length ? (
        <>
          <VisitListTable visits={items} fullNames={fullNames} />
          <p className="flex flex-wrap justify-end gap-x-4 px-4 py-3 text-sm sm:px-5" aria-label={t.totals}>
            <span><span className="text-secondary">{t.visits}</span> <span className="font-semibold tabular-nums">{format.number(total)}</span></span>
            {totals.units > 0 && <span><span className="text-secondary">{t.units}</span> <span className="font-semibold tabular-nums">{format.number(totals.units, 2)}</span></span>}
            {totals.minutes > 0 && <span><span className="text-secondary">{t.timeDelivered}</span> <span className="font-semibold tabular-nums">{format.duration(totals.minutes)}</span></span>}
          </p>
          <ListFoot page={page} total={total} />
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
