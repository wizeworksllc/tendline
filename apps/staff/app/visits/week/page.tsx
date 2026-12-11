import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import type { VisitSummary } from "@tendline/contracts";
import { ChevronLeft, ChevronRight, MapPin } from "@tendline/ui/icons";
import { PageHeader } from "@/components/page-header";
import { StateLabel } from "@/components/state-label";
import { clientInitials } from "@/lib/clients";
import { weekLabel } from "@/lib/crisis";
import { clock, shiftDay, visitState } from "@/lib/visits";
import { getWords } from "@/lib/lang";
import { visitOptions, weekVisits } from "../data";
import { ScheduleVisitDialog } from "../dialogs";
import { ExportLink } from "../export-link";
import { LayoutSwitch } from "../layout-switch";
import { VisitsBar } from "../visits-bar";

export const metadata: Metadata = { title: "Visits this week" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dayName = (isoDay: string, opts: Intl.DateTimeFormatOptions) => new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

/** One visit on the board: when, whose (initials), and its state as a Silica state badge. The whole card opens the visit. */
async function Chip({ v }: { v: VisitSummary }) {
  const { lang } = await getWords();
  return (
    <Link href={`/visits/${v.id}`} className={clickableCardClasses({ className: "no-underline" })}>
      <CardBody className="items-start gap-1 p-2 text-sm">
        <span className="font-semibold tabular-nums">
          {clock(v.scheduledStart.time)} · {clientInitials(v.client)}
        </span>
        <StateLabel {...visitState(v, lang)} />
      </CardBody>
    </Link>
  );
}

/**
 * VISIT-01: the week board. One row per consultant, one column per day, each
 * visit a chip that opens it. Weekend days show only when something is booked on
 * them. Below 1280 px the same visits are listed day by day.
 */
export default async function VisitsWeekPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { week: asked } = await searchParams;
  const { lang } = await getWords();
  const [w, options] = await Promise.all([weekVisits(asked), visitOptions()]);
  const { week, today, items, counts } = w;
  const thisWeek = shiftDay(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const href = (monday: string) => (monday === thisWeek ? "/visits/week" : `/visits/week?week=${monday}`);

  const all = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
  const days = all.filter((d, i) => i < 5 || items.some((v) => v.scheduledStart.day === d));
  const people = [...new Map(items.map((v) => [v.staff.id, v.staff])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const at = (staffId: string, day: string) => items.filter((v) => v.staff.id === staffId && v.scheduledStart.day === day);

  const summary = counts.all
    ? [
        `${week === thisWeek ? "This week" : "Week"}, ${weekLabel(week, lang)}: ${plural(counts.all, "visit", "visits")}.`,
        counts.done ? `${counts.done} done.` : "",
        counts.attention ? `${plural(counts.attention, "needs", "need")} attention.` : "",
        counts.upcoming ? `${counts.upcoming} still to come.` : "",
      ]
        .filter(Boolean)
        .join(" ")
    : `${week === thisWeek ? "This week" : "Week"}, ${weekLabel(week, lang)}: no visits booked.`;

  const dayHref = week === thisWeek ? "/visits" : `/visits?day=${week}`;
  const head = (d: string) => (
    <>
      {dayName(d, { weekday: "short" })} {Number(d.slice(8))}
      {d === today && <span className="font-normal text-primary"> · Today</span>}
    </>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Visits"
        description={summary}
        actions={<ScheduleVisitDialog options={options} day={week <= today ? today : week} />}
      />

      <VisitsBar
        filters={
          <>
            <div className="flex items-center gap-1">
              <Link href={href(shiftDay(week, -7))} className="btn btn-ghost btn-square" aria-label="Previous week">
                <ChevronLeft aria-hidden />
              </Link>
              <Link href={href(shiftDay(week, 7))} className="btn btn-ghost btn-square" aria-label="Next week">
                <ChevronRight aria-hidden />
              </Link>
            </div>
            <span className="font-semibold">{weekLabel(week, lang)}</span>
            {week !== thisWeek && (
              <Link href="/visits/week" className="btn">
                This week
              </Link>
            )}
          </>
        }
        exportLink={items.length > 0 && <ExportLink href={`/visits/export?from=${week}&to=${shiftDay(week, 6)}`} label="Export week" />}
        layout={<LayoutSwitch current="week" dayHref={dayHref} weekHref={href(week)} />}
        oneRow="compact"
      />

      {!items.length ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<MapPin aria-hidden />}
              title={`No visits booked ${week === thisWeek ? "this week" : `for ${weekLabel(week, lang)}`}`}
              description="Visits booked for the week show here, one row for each consultant."
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <Card className="hidden xl:block">
            <Table size="sm" className="table-fixed" aria-label={`Visits, ${weekLabel(week, lang)}`}>
              <thead>
                <tr>
                  <th scope="col" className="w-40">
                    <span className="sr-only">Consultant</span>
                  </th>
                  {days.map((d) => (
                    <th key={d} scope="col" className={d === today ? "bg-primary/10 text-base-content" : undefined}>
                      {head(d)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className="align-top">
                      <Link href={`/visits?staff=${p.id}`} className="link link-hover">
                        {p.name}
                      </Link>
                    </th>
                    {days.map((d) => (
                      <td key={d} className="align-top">
                        <div className="flex flex-col gap-1.5">
                          {at(p.id, d).map((v) => (
                            <Chip key={v.id} v={v} />
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>

          <div className="flex flex-col gap-4 xl:hidden">
            {all
              .filter((d) => items.some((v) => v.scheduledStart.day === d))
              .map((d) => (
                <Card key={d}>
                  <CardBody className="gap-1">
                    <Heading level={2} size={6}>
                      {dayName(d, { weekday: "long", month: "short", day: "numeric" })}
                      {d === today && <span className="font-normal text-primary"> · Today</span>}
                    </Heading>
                    <List>
                      {items
                        .filter((v) => v.scheduledStart.day === d)
                        .map((v) => (
                          <ListRow key={v.id} className="relative flex-wrap items-start gap-x-3 gap-y-1 px-0 py-2.5">
                            <span className="flex min-w-0 flex-1 basis-40 flex-col gap-0.5">
                              <Link href={`/visits/${v.id}`} className="link link-hover font-semibold tabular-nums after:absolute after:inset-0">
                                {clock(v.scheduledStart.time)} · {clientInitials(v.client)}
                              </Link>
                              <span className="text-sm text-secondary">{v.staff.name}</span>
                            </span>
                            <StateLabel {...visitState(v, lang)} />
                          </ListRow>
                        ))}
                    </List>
                  </CardBody>
                </Card>
              ))}
          </div>

          <p className="text-sm text-secondary">Clients show as initials. Open a visit for the full record.</p>
        </>
      )}
    </div>
  );
}
