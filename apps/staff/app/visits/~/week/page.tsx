import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { hoursWords } from "@tendline/i18n";
import { ChevronLeft, ChevronRight, MapPin } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { visitColor, VisitStageLine } from "@tendline/ui/visit-look";
import { StateLabel } from "@/components/state-label";
import { clientLabel, listName, seesAllNames } from "@/lib/clients";
import { currentUser } from "@/lib/session";
import { weekLabel } from "@/lib/crisis";
import { showsState, shiftDay, visitState, weekdayShort } from "@/lib/visits";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { weekVisits } from "../../data";
import { ScheduleVisitLink } from "../../schedule-button";
import { ExportLink } from "../../export-link";
import { LayoutSwitch } from "../../layout-switch";
import { RegionFilter } from "../../region-filter";
import { VisitsBar } from "../../visits-bar";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.week.title };
}

/**
 * One visit on the board: when and whose, on one line (CLIENT-01: "Zepeda, N." for
 * an Owner or Operations, initials for others). Its colour is where it
 * stands (D-168); a word shows only when it is not plain booked. All of it opens the visit.
 */
async function Chip({ v, fullNames }: { v: VisitSummary; fullNames: boolean }) {
  const { t, terms, f } = await getWords();
  const stage = visitStage(v);
  const says = terms.visitStage[stage];
  const name = clientLabel(v.client, fullNames, true);
  const time = f.clock(v.scheduledStart.time);
  return (
    <Link
      href={`/visits/${v.id}`}
      title={`${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)} · ${fullNames ? listName(v.client) : name} · ${says}`}
      className={`flex min-w-0 flex-col items-start gap-0.5 rounded-field px-2 py-1.5 text-sm no-underline hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${visitColor(stage)}`}
    >
        <span className="flex w-full min-w-0 flex-wrap gap-x-1">
          <span className="shrink-0 whitespace-nowrap tabular-nums">{time}</span>
          {/* S20: the name moves whole under the time when the column is narrow; it cuts only if longer than the whole card. */}
          <span className="max-w-full truncate font-semibold">{name}</span>
        </span>
        {stage !== "booked" && <VisitStageLine stage={stage} text={says} />}
        {/* PLAT-08: the link is named by what shows, then the rest out of sight. */}
        <span className="sr-only">{t.visits.visits.timeline.blockRest(stage === "booked" ? says : null, f.clock(v.scheduledEnd.time))}</span>
    </Link>
  );
}

/**
 * VISIT-01: the week board. One row per consultant, one column per day, each
 * visit a chip that opens it. Weekend days show only when something is booked on
 * them. Below 1280 px the same visits are listed day by day.
 */
export default async function VisitsWeekPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { week: asked, region } = await searchParams;
  const { lang, t: words, f } = await getWords();
  const t = words.visits.week;
  const ow = hoursWords(lang).off;
  const day = words.visits.visits;
  const [w, me] = await Promise.all([weekVisits({ week: asked, region }), currentUser()]);
  const fullNames = seesAllNames(me?.roles ?? []);
  const { week, today, items, counts } = w;
  const thisWeek = shiftDay(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  /** The address keeps the region chosen (VISIT-01). */
  const withRegion = (path: string, p: Record<string, string | undefined> = {}) => {
    const q = new URLSearchParams(Object.entries({ ...p, region }).filter(([, v]) => v) as [string, string][]);
    return q.size ? `${path}?${q}` : path;
  };
  const href = (monday: string) => withRegion("/visits/week", { week: monday === thisWeek ? undefined : monday });

  const all = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
  const days = all.filter((d, i) => i < 5 || items.some((v) => v.scheduledStart.day === d));
  const people = [...new Map(items.map((v) => [v.staff.id, v.staff])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const at = (staffId: string, day: string) => items.filter((v) => v.staff.id === staffId && v.scheduledStart.day === day);

  const lead = t.lead(week === thisWeek, weekLabel(week, lang));
  // The line counts the visits that stand; All also lists the cancelled ones (D-139).
  const booked = counts.all - counts.cancelled;
  const summary = booked
    ? [
        t.count(lead, booked),
        counts.done ? day.done(counts.done) : "",
        counts.attention ? day.attention(counts.attention) : "",
        counts.upcoming ? day.toCome(counts.upcoming) : "",
      ]
        .filter(Boolean)
        .join(" ")
    : t.none(lead);

  const dayHref = withRegion("/visits", { day: week === thisWeek ? undefined : week });
  const head = (d: string) => (
    <>
      {f.label(weekdayShort(d, lang))} {Number(d.slice(8))}
      {d === today && <span className="font-normal text-primary"> · {words.common.today}</span>}
    </>
  );

  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={day.title}
        description={summary}
        actions={
          <>
            <SetUp page="visits" />
            <ScheduleVisitLink start={{ day: week, from: "week" }} />
          </>
        }
      />

      <VisitsBar
        filters={
          <>
            <div className="flex items-center gap-1">
              <Link href={href(shiftDay(week, -7))} className="btn btn-ghost btn-square" aria-label={t.previous}>
                <ChevronLeft aria-hidden />
              </Link>
              <Link href={href(shiftDay(week, 7))} className="btn btn-ghost btn-square" aria-label={t.next}>
                <ChevronRight aria-hidden />
              </Link>
            </div>
            <span className="font-semibold">{weekLabel(week, lang)}</span>
            {week !== thisWeek && (
              <Link href={href(thisWeek)} className="btn">
                {t.thisWeek}
              </Link>
            )}
            <RegionFilter regions={w.regions} />
          </>
        }
        exportLink={items.length > 0 && <ExportLink href={withRegion("/visits/export", { from: week, to: shiftDay(week, 6) })} label={day.exportWeek} />}
        layout={<LayoutSwitch current="week" dayHref={dayHref} weekHref={href(week)} />}
        oneRow="compact"
      />

      {/* PTO-03: who has approved time off this week, so nobody is booked on it by mistake. */}
      {w.off.length > 0 && (
        <p className="text-sm text-secondary">
          <span className="font-semibold text-base-content">{ow.weekOff}:</span>{" "}
          {w.off
            .map((o) =>
              ow.weekOffLine(
                o.staff.name,
                o.part ? `${f.shortDay(o.firstDay)}, ${f.clockRange(o.part.start, o.part.end)}` : o.firstDay === o.lastDay ? f.shortDay(o.firstDay) : ow.dayRange(f.shortDay(o.firstDay), f.shortDay(o.lastDay)),
              ),
            )
            .join("; ")}
        </p>
      )}

      {!items.length ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<MapPin aria-hidden />}
              title={t.empty(week === thisWeek, weekLabel(week, lang))}
              description={t.emptyText}
              actions={
                region ? (
                  <Link href={week === thisWeek ? "/visits/week" : `/visits/week?week=${week}`} className="btn">
                    {day.showEveryone}
                  </Link>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <Card className="hidden xl:block">
            <Table size="sm" className="table-fixed" aria-label={t.table(weekLabel(week, lang))}>
              <thead>
                <tr>
                  <th scope="col" className="w-40">
                    <span className="sr-only">{day.consultant}</span>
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
                            <Chip key={v.id} v={v} fullNames={fullNames} />
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>

          {/* Under 1280 px one card a day: two across on a tablet, three when the page is wider. */}
          <div className="@container xl:hidden">
          <div className="grid grid-cols-1 items-start gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {all
              .filter((d) => items.some((v) => v.scheduledStart.day === d))
              .map((d) => (
                <Card key={d}>
                  <CardBody className="gap-1">
                    <Heading level={2} size={6}>
                      {f.label(f.longDay(d))}
                      {d === today && <span className="font-normal text-primary"> · {words.common.today}</span>}
                    </Heading>
                    <List>
                      {items
                        .filter((v) => v.scheduledStart.day === d)
                        .map((v) => (
                          <ListRow key={v.id} className="relative flex-wrap items-start gap-x-3 gap-y-1 px-0 py-2.5">
                            <span className="flex min-w-0 flex-1 basis-40 flex-col gap-0.5">
                              <Link href={`/visits/${v.id}`} className="link link-hover font-semibold row-link">
                                <span className="tabular-nums">{f.clock(v.scheduledStart.time)}</span> · {clientLabel(v.client, fullNames)}
                              </Link>
                              <span className="text-sm text-secondary">{v.staff.name}</span>
                            </span>
                            {showsState(v) && <StateLabel {...visitState(v, lang)} />}
                          </ListRow>
                        ))}
                    </List>
                  </CardBody>
                </Card>
              ))}
          </div>
          </div>

          <p className="text-sm text-secondary">{fullNames ? t.key : t.initials}</p>
        </>
      )}
    </div>
  );
}
