import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MapPin } from "@tendline/ui/icons";
import { ExportLink } from "./export-link";
import { VisitsBar } from "./visits-bar";
import { VISIT_LIST_QUERY, VISIT_VIEWS } from "@tendline/contracts";
import { PageHeader } from "@/components/page-header";
import { StatusTabs } from "@/components/status-tabs";
import { getWords } from "@/lib/lang";
import { listVisits, visitOptions, type VisitFilters } from "./data";
import { ScheduleVisitDialog } from "./dialogs";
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
  const [list, options, { t: words, terms, f: format }] = await Promise.all([listVisits({ ...f, view }), visitOptions(), getWords()]);
  const t = words.visits.visits;
  const { day, today, items, counts } = list;

  const href = (changes: Partial<VisitFilters>) => {
    const next = { ...f, ...changes };
    if (next.day === today) delete next.day;
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/visits${p.size ? `?${p}` : ""}`;
  };
  const person = options.staff.find((s) => s.id === f.staff)?.name ?? null;
  const when = day === today ? t.todayIs(format.longDay(day)) : format.longDay(day);
  const summary = counts.all
    ? [t.count(when, counts.all, person), counts.done ? t.done(counts.done) : "", counts.attention ? t.attention(counts.attention) : ""]
        .filter(Boolean)
        .join(" ")
    : t.noneBooked(when, person);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t.title}
        description={summary}
        actions={<ScheduleVisitDialog options={options} day={day < today ? today : day} staffId={f.staff} />}
      />

      <VisitsBar
        filters={<VisitToolbar day={day} today={today} staff={options.staff} />}
        exportLink={items.length > 0 && <ExportLink href={`/visits/export?from=${day}&to=${day}${f.staff ? `&staff=${f.staff}` : ""}`} label={t.exportDay} />}
        layout={
          <LayoutSwitch
            current="day"
            dayHref={href({})}
            weekHref={day === today ? "/visits/week" : `/visits/week?week=${day}`}
            mapHref={day === today ? "/visits/map" : `/visits/map?day=${day}`}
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
        <VisitsTable visits={items} />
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
                ) : f.staff ? (
                  <Link href={href({ staff: undefined })} className="btn">{t.showEveryone}</Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
