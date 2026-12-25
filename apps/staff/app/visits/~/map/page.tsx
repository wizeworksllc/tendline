import type { Metadata } from "next";
import { tilesFromEnv } from "@tendline/adapter-map";
import { VISIT_MAP_QUERY, type VisitMapQuery } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { mapVisits, visitOptions } from "../../data";
import { ScheduleVisitLink } from "../../schedule-button";
import { LayoutSwitch } from "../../layout-switch";
import { VisitsBar } from "../../visits-bar";
import { VisitToolbar } from "../../toolbar";
import { VisitsMap } from "./visits-map";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.map.title };
}

/** VISIT-01, D-47: where the day's visits checked in, initials only, for one consultant or region or everyone. */
export default async function VisitsMapPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitMapQuery = Object.fromEntries(VISIT_MAP_QUERY.map((k) => [k, raw[k] || undefined]));
  const [map, options, { t: words, f: format }] = await Promise.all([mapVisits(f), visitOptions(), getWords()]);
  const t = words.visits.map;
  const { day, today, pins, waiting, regions } = map;

  const when = day === today ? words.visits.visits.todayIs(format.longDay(day)) : format.longDay(day);
  const summary = [t.onMap(when, pins.length), waiting ? t.notYet(waiting) : ""]
    .filter(Boolean)
    .join(" ");
  /** The other views keep the day and region chosen (VISIT-01). */
  const withRegion = (path: string, p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ ...p, region: f.region }).filter(([, v]) => v) as [string, string][]);
    return q.size ? `${path}?${q}` : path;
  };
  const onDay = day === today ? undefined : day;
  const weekHref = withRegion("/visits/week", { week: onDay });

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={words.visits.visits.title}
        description={summary}
        actions={
          <>
            <SetUp page="visits" />
            <ScheduleVisitLink start={{ day, staff: f.staff, from: "map" }} />
          </>
        }
      />

      <VisitsBar
        filters={<VisitToolbar day={day} today={today} staff={options.staff} base="/visits/map" regions={regions} />}
        layout={<LayoutSwitch current="map" dayHref={withRegion("/visits", { day: onDay })} weekHref={weekHref} mapHref={withRegion("/visits/map", { day: onDay })} />}
      />

      <VisitsMap tiles={tilesFromEnv(process.env)} pins={pins} waiting={waiting} />
    </div>
  );
}
