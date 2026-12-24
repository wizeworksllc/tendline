import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MapPin } from "@tendline/ui/icons";
import { ExportLink } from "./export-link";
import { VisitsBar } from "./visits-bar";
import { VISIT_LIST_QUERY, VISIT_VIEWS } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { StatusTabs } from "@/components/status-tabs";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { seesAllNames } from "@/lib/clients";
import { currentUser } from "@/lib/session";
import { listVisits, visitOptions, type VisitFilters } from "./data";
import { DayTimeline } from "./day-timeline";
import { ScheduleVisitLink } from "./schedule-button";
import { LayoutSwitch } from "./layout-switch";
import { VisitToolbar } from "./toolbar";
import { VisitsTable } from "./visits-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.visits.title };
}

/** VISIT-01, VISIT-04: one day of visits, by time, with what each check found. */
export default async function VisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitFilters = Object.fromEntries(VISIT_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = VISIT_VIEWS.find((v) => v === f.view) ?? "all";
  const [list, options, { t: words, terms, f: format }, me] = await Promise.all([listVisits({ ...f, view }), visitOptions(), getWords(), currentUser()]);
  const fullNames = seesAllNames(me?.roles ?? []);
  const t = words.visits.visits;
  const { day, today, items, counts } = list;

  const href = (changes: Partial<VisitFilters>) => {
    const next = { ...f, ...changes };
    if (next.day === today) delete next.day;
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/visits${p.size ? `?${p}` : ""}`;
  };
  /** The other views keep the region chosen (VISIT-01). */
  const withRegion = (path: string, p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ ...p, region: f.region }).filter(([, v]) => v) as [string, string][]);
    return q.size ? `${path}?${q}` : path;
  };
  const exportQuery = new URLSearchParams(Object.entries({ from: day, to: day, staff: f.staff, region: f.region }).filter(([, v]) => v) as [string, string][]);
  const person = options.staff.find((s) => s.id === f.staff)?.name ?? null;
  const when = day === today ? t.todayIs(format.longDay(day)) : format.longDay(day);
  // The line counts the visits that stand; All also lists the cancelled ones (D-139).
  const booked = counts.all - counts.cancelled;
  const summary = booked
    ? [t.count(when, booked, person), counts.done ? t.done(counts.done) : "", counts.attention ? t.attention(counts.attention) : ""]
        .filter(Boolean)
        .join(" ")
    : t.noneBooked(when, person);

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={summary}
        actions={
          <>
            <SetUp page="visits" />
            <ScheduleVisitLink start={{ day, staff: f.staff, from: "day" }} />
          </>
        }
      />

      <VisitsBar
        filters={<VisitToolbar day={day} today={today} staff={options.staff} regions={list.regions} />}
        exportLink={items.length > 0 && <ExportLink href={`/visits/export?${exportQuery}`} label={t.exportDay} />}
        layout={
          <LayoutSwitch
            current="day"
            dayHref={href({})}
            weekHref={withRegion("/visits/week", { week: day === today ? undefined : day })}
            mapHref={withRegion("/visits/map", { day: day === today ? undefined : day })}
          />
        }
      />

      <StatusTabs
        label={t.shown}
        tabs={VISIT_VIEWS.map((v) => ({
          label: terms.visitView[v],
          href: href({ view: v === "all" ? undefined : v }),
          count: counts[v],
          current: v === view,
        }))}
      />

      {items.length ? (
        <>
          <DayTimeline visits={items} day={day} today={today} fullNames={fullNames} />
          <VisitsTable visits={items} fullNames={fullNames} />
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
                ) : f.staff || f.region ? (
                  <Link href={href({ staff: undefined, region: undefined })} className="btn">{t.showEveryone}</Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
