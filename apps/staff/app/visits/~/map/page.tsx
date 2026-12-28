import type { Metadata } from "next";
import { tilesFromEnv } from "@tendline/adapter-map";
import { VISIT_MAP_QUERY, type VisitMapQuery } from "@tendline/contracts";
import { PageHeader } from "@tendline/ui/page-header";
import { SetUp } from "@/components/settings/set-up";
import { seesAllNames } from "@/lib/clients";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { AddVisitLink } from "../../add-visit-link";
import { mapVisits, visitOptions } from "../../data";
import { LateVisits } from "../../late-visits";
import { dayPeriod } from "../../periods";
import { VisitsFilters } from "../../views";
import { VisitsMap } from "./visits-map";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.map.title };
}

/** VISIT-01, D-47, D-169: where the day's visits checked in, initials only, narrowed by the one search bar. */
export default async function VisitsMapPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitMapQuery = Object.fromEntries(VISIT_MAP_QUERY.map((k) => [k, raw[k] || undefined]));
  const [map, options, { t: words, f: format }, me] = await Promise.all([mapVisits(f), visitOptions(), getWords(), currentUser()]);
  const { day, today, pins, waiting, regions } = map;
  const t = words.visits.visits;
  const fullNames = seesAllNames(me?.roles ?? []);
  const label = (d: string) => format.label(format.shortDay(d));

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.title}
        description={words.visits.page.onMap(day === today ? words.common.today : label(day), pins.length)}
        actions={
          <>
            <SetUp page="visits" />
            <AddVisitLink start={{ day, staff: f.staff, from: "map" }} />
          </>
        }
      />

      <VisitsFilters
        current="map"
        day={day === today ? undefined : day}
        client={map.client}
        fullNames={fullNames}
        period={dayPeriod(day, today, words, label)}
        filters={[
          { key: "staff", label: t.consultant, icon: "staff", options: [{ value: "", label: words.common.everyone }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))] },
          ...(regions.length > 1 ? [{ key: "region", label: t.region, icon: "place" as const, options: [{ value: "", label: t.allRegions }, ...regions.map((r) => ({ value: r, label: r }))] }] : []),
        ]}
      />

      <VisitsMap tiles={tilesFromEnv(process.env)} pins={pins} waiting={waiting} />
      <LateVisits today={today} fullNames={fullNames} />
    </div>
  );
}
