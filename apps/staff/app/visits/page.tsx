import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSize, listSort, visitPageSorts, VISIT_LIST_QUERY, VISIT_VIEWS } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { Download, MapPin } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { PageHeader } from "@tendline/ui/page-header";
import { LogsFoot } from "@/components/service-logs/usage";
import { SetUp } from "@/components/settings/set-up";
import { listName, seesAllNames } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { AddVisitLink } from "./add-visit-link";
import { listVisits, visitOptions, type VisitFilters } from "./data";
import { DayTimeline } from "./day-timeline";
import { LateVisits } from "./late-visits";
import { dayPeriod } from "./periods";
import { VisitsFilters } from "./views";
import { VisitRows } from "./~/list/visits-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.visits.title };
}

/** VISIT-01, D-169: one day of visits: who is where on a timeline, then the same rows as the List. */
export default async function VisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitFilters = Object.fromEntries(VISIT_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = VISIT_VIEWS.find((v) => v === f.view) ?? "all";
  const [list, options, { lang, t: words, terms, f: format }, me] = await Promise.all([listVisits({ ...f, view }), visitOptions(), getWords(), currentUser()]);
  const fullNames = seesAllNames(me?.roles ?? []);
  const t = words.visits.visits;
  const { day, today, items, counts, regions } = list;

  const href = (changes: Partial<VisitFilters>) => {
    const p = new URLSearchParams(Object.entries({ ...f, ...changes }).filter(([, v]) => v) as [string, string][]);
    return `/visits${p.size ? `?${p}` : ""}`;
  };
  // The day comes whole, for the timeline, so its rows are sorted and paged here.
  const sort = listSort(raw.sort, visitPageSorts("all"), "visit");
  const by = {
    visit: (v: (typeof items)[number]) => v.scheduledStart.time,
    client: (v: (typeof items)[number]) => listName(v.client),
    service: (v: (typeof items)[number]) => v.service.name,
    staff: (v: (typeof items)[number]) => v.staff.name,
    status: (v: (typeof items)[number]) => terms.visitStage[visitStage(v)],
    waiting: (v: (typeof items)[number]) => v.scheduledStart.time,
  }[sort.key];
  const sorted = [...items].sort((a, b) => (by(a).localeCompare(by(b), lang) || a.scheduledStart.time.localeCompare(b.scheduledStart.time)) * (sort.down ? -1 : 1));
  const size = listSize(raw.size);
  const page = Math.min(Math.max(1, Number(raw.page) || 1), Math.max(1, Math.ceil(sorted.length / size)));
  const exportHref = items.length ? `/visits/export?${new URLSearchParams(Object.entries({ from: day, to: day, staff: f.staff, region: f.region, client: f.client }).filter(([, v]) => v) as [string, string][])}` : null;
  const when = day === today ? words.common.today : format.label(format.shortDay(day));
  // The line counts the visits that stand; All also lists the cancelled ones (D-139).
  const booked = counts.all - counts.cancelled;

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={words.visits.page.onDay(when, booked, counts.attention)}
        actions={
          <>
            <SetUp page="visits" />
            {exportHref && (
              <a href={exportHref} className="btn max-sm:hidden" download>
                <Download aria-hidden />
                {words.common.export}
              </a>
            )}
            <AddVisitLink start={{ day, staff: f.staff, from: "day" }} />
          </>
        }
      />

      <VisitsFilters
        current="day"
        day={day === today ? undefined : day}
        client={list.client}
        fullNames={fullNames}
        period={dayPeriod(day, today, words, (d) => format.label(format.shortDay(d)))}
        filters={[
          { key: "view", label: words.serviceLogs.statusHead, icon: "status", start: "all", options: VISIT_VIEWS.map((s) => ({ value: s, label: terms.visitView[s], count: counts[s] })) },
          { key: "staff", label: t.consultant, icon: "staff", options: [{ value: "", label: words.common.everyone }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))] },
          ...(regions.length > 1 ? [{ key: "region", label: t.region, icon: "place" as const, options: [{ value: "", label: t.allRegions }, ...regions.map((r) => ({ value: r, label: r }))] }] : []),
        ]}
        exportHref={exportHref}
      />

      {items.length ? (
        <>
          <DayTimeline visits={items} day={day} today={today} fullNames={fullNames} />
          <IndexList>
            <VisitRows items={sorted.slice((page - 1) * size, page * size)} view="all" today={today} day fullNames={fullNames} />
            <LogsFoot page={page} total={sorted.length} />
          </IndexList>
        </>
      ) : (
        <Card>
          <CardBody>
            <EmptyState
              icon={<MapPin aria-hidden />}
              title={view === "all" ? (day === today ? t.emptyToday : t.emptyOn(format.longDay(day))) : t.emptyView(terms.visitView[view])}
              description={terms.visitViewEmpty[view]}
              actions={
                view !== "all" ? (
                  <Link href={href({ view: undefined })} className="btn">{t.showAll}</Link>
                ) : f.staff || f.region || f.client ? (
                  <Link href={href({ staff: undefined, region: undefined, client: undefined })} className="btn">{t.showEveryone}</Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      )}
      <LateVisits today={today} fullNames={fullNames} />
    </div>
  );
}
