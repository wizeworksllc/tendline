import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { Download, MapPin } from "@tendline/ui/icons";
import { VISIT_LIST_QUERY, VISIT_VIEWS } from "@tendline/contracts";
import { PageHeader } from "@/components/page-header";
import { StatusTabs } from "@/components/status-tabs";
import { longDay } from "@/lib/visits";
import { words } from "@/lib/words";
import { listVisits, visitOptions, type VisitFilters } from "./data";
import { ScheduleVisitDialog } from "./dialogs";
import { LayoutSwitch } from "./layout-switch";
import { VisitToolbar } from "./toolbar";
import { VisitsTable } from "./visits-table";

export const metadata: Metadata = { title: "Visits" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** VISIT-01, VISIT-04: one day of visits, by time, with what each check found. */
export default async function VisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const f: VisitFilters = Object.fromEntries(VISIT_LIST_QUERY.map((k) => [k, raw[k] || undefined]));
  const view = VISIT_VIEWS.find((v) => v === f.view) ?? "all";
  const [list, options] = await Promise.all([listVisits({ ...f, view }), visitOptions()]);
  const { day, today, items, counts } = list;

  const href = (changes: Partial<VisitFilters>) => {
    const next = { ...f, ...changes };
    if (next.day === today) delete next.day;
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]);
    return `/visits${p.size ? `?${p}` : ""}`;
  };
  const person = options.staff.find((s) => s.id === f.staff);
  const when = day === today ? "Today" : longDay(day);
  const summary = counts.all
    ? [
        `${when}${day === today ? `, ${longDay(day)}` : ""}: ${plural(counts.all, "visit", "visits")}${person ? ` for ${person.name}` : ""}.`,
        counts.done ? `${counts.done} done.` : "",
        counts.attention ? `${plural(counts.attention, "needs", "need")} attention.` : "",
      ]
        .filter(Boolean)
        .join(" ")
    : `${when}${day === today ? `, ${longDay(day)}` : ""}: no visits booked${person ? ` for ${person.name}` : ""}.`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Visits"
        description={summary}
        actions={<ScheduleVisitDialog options={options} day={day < today ? today : day} staffId={f.staff} />}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <VisitToolbar day={day} today={today} staff={options.staff} />
        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <a href={`/visits/export?from=${day}&to=${day}${f.staff ? `&staff=${f.staff}` : ""}`} className="btn btn-ghost" download>
              <Download aria-hidden /> Export day
            </a>
          )}
          <LayoutSwitch current="day" dayHref={href({})} weekHref={day === today ? "/visits/week" : `/visits/week?week=${day}`}
          mapHref={day === today ? "/visits/map" : `/visits/map?day=${day}`}
          />
        </div>
      </div>

      <StatusTabs
        label="Visits shown"
        tabs={VISIT_VIEWS.map((v) => ({
          label: words.visitView[v],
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
              title={view === "all" ? `No visits ${day === today ? "today" : `on ${longDay(day)}`}` : `No visits under ${words.visitView[view].toLowerCase()}`}
              description={words.visitViewEmpty[view]}
              actions={
                view !== "all" ? (
                  <Link href={href({ view: undefined })} className="btn">Show all visits</Link>
                ) : f.staff ? (
                  <Link href={href({ staff: undefined })} className="btn">Show everyone</Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
