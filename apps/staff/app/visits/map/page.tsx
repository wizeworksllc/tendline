import type { Metadata } from "next";
import { tilesFromEnv } from "@tendline/adapter-map";
import { VISIT_MAP_QUERY, type VisitMapQuery } from "@tendline/contracts";
import { PageHeader } from "@/components/page-header";
import { longDay } from "@/lib/visits";
import { mapVisits, visitOptions } from "../data";
import { ScheduleVisitDialog } from "../dialogs";
import { LayoutSwitch } from "../layout-switch";
import { VisitsBar } from "../visits-bar";
import { VisitToolbar } from "../toolbar";
import { VisitsMap } from "./visits-map";

export const metadata: Metadata = { title: "Visits map" };

/** VISIT-01, D-47: where the day's visits checked in, initials only, for one consultant or region or everyone. */
export default async function VisitsMapPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitMapQuery = Object.fromEntries(VISIT_MAP_QUERY.map((k) => [k, raw[k] || undefined]));
  const [map, options] = await Promise.all([mapVisits(f), visitOptions()]);
  const { day, today, pins, waiting, regions } = map;

  const when = day === today ? `Today, ${longDay(day)}` : longDay(day);
  const summary = [
    `${when}: ${pins.length === 1 ? "1 check-in" : `${pins.length} check-ins`} on the map.`,
    waiting ? `${waiting === 1 ? "1 visit has" : `${waiting} visits have`} not checked in yet.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const onDay = day === today ? "" : `?day=${day}`;
  const weekHref = day === today ? "/visits/week" : `/visits/week?week=${day}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Visits"
        description={summary}
        actions={<ScheduleVisitDialog options={options} day={day < today ? today : day} staffId={f.staff} />}
      />

      <VisitsBar
        filters={<VisitToolbar day={day} today={today} staff={options.staff} base="/visits/map" regions={regions} />}
        layout={<LayoutSwitch current="map" dayHref={`/visits${onDay}`} weekHref={weekHref} mapHref={`/visits/map${onDay}`} />}
      />

      <VisitsMap tiles={tilesFromEnv(process.env)} pins={pins} waiting={waiting} />
    </div>
  );
}
