import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import type { VisitSummary } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { hoursWords } from "@tendline/i18n";
import { ChevronRight, Download, MapPin } from "@tendline/ui/icons";
import { PageHeader } from "@tendline/ui/page-header";
import { visitColor, VisitStageLine } from "@tendline/ui/visit-look";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { clientLabel, fullName, listName, seesAllNames } from "@/lib/clients";
import { currentUser } from "@/lib/session";
import { weekLabel } from "@/lib/crisis";
import { shiftDay, stageState, weekdayShort } from "@/lib/visits";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { AddVisitLink } from "../../add-visit-link";
import { visitOptions, weekVisits } from "../../data";
import { LateVisits } from "../../late-visits";
import { mondayOf, weekPeriod } from "../../periods";
import { VisitsFilters } from "../../views";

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
      scroll={false}
      title={`${f.clockRange(v.scheduledStart.time, v.scheduledEnd.time)} · ${fullNames ? listName(v.client) : name} · ${says}`}
      className={`flex min-w-0 flex-col items-start gap-0.5 rounded-field px-2 py-1.5 text-sm no-underline hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${visitColor(stage)}`}
    >
        <span className="whitespace-nowrap tabular-nums">{time}</span>
        <span className="max-w-full truncate font-semibold">{name}</span>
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
  const { week: asked, region, staff, client } = await searchParams;
  const { lang, t: words, terms, f } = await getWords();
  const t = words.visits.week;
  const ow = hoursWords(lang).off;
  const day = words.visits.visits;
  const [w, me, options] = await Promise.all([weekVisits({ week: asked, region, staff, client }), currentUser(), visitOptions()]);
  const fullNames = seesAllNames(me?.roles ?? []);
  const { week, today, items, counts, regions } = w;
  const thisWeek = mondayOf(today);
  const narrowed = !!(region || staff || client);

  const all = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
  const days = all.filter((d, i) => i < 5 || items.some((v) => v.scheduledStart.day === d));
  const people = [...new Map(items.map((v) => [v.staff.id, v.staff])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const at = (staffId: string, day: string) => items.filter((v) => v.staff.id === staffId && v.scheduledStart.day === day);

  // The line counts the visits that stand; All also lists the cancelled ones (D-139).
  const booked = counts.all - counts.cancelled;
  const p = words.visits.page;
  const summary = week === thisWeek ? p.thisWeek(booked, counts.attention) : p.inWeek(weekLabel(week, lang), booked, counts.attention);
  const exportHref = items.length ? `/visits/export?${new URLSearchParams(Object.entries({ from: week, to: shiftDay(week, 6), region, staff, client }).filter(([, v]) => v) as [string, string][])}` : null;
  const holiday = (d: string) => w.holidays.find((h) => h.day === d)?.name;
  const head = (d: string) => (
    <>
      {f.label(weekdayShort(d, lang))} {Number(d.slice(8))}
      {d === today && <span className="sr-only"> · {words.common.today}</span>}
      {/* PLAT-07: only crisis visits, or none, are booked on a holiday. */}
      {holiday(d) && <span className="font-normal text-secondary" title={holiday(d)}> {p.holiday}</span>}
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
            {exportHref && (
              <a href={exportHref} className="btn max-sm:hidden" download>
                <Download aria-hidden />
                {words.common.export}
              </a>
            )}
            <AddVisitLink start={{ day: week === thisWeek ? undefined : week, staff, from: "week" }} />
          </>
        }
      />

      <VisitsFilters
        current="week"
        day={week === thisWeek ? undefined : week}
        client={w.client}
        fullNames={fullNames}
        period={weekPeriod(week, today, words.visits, (monday) => weekLabel(monday, lang))}
        filters={[
          { key: "staff", label: day.consultant, icon: "staff", options: [{ value: "", label: words.common.everyone }, ...options.staff.map((s) => ({ value: s.id, label: s.name }))] },
          ...(regions.length > 1 ? [{ key: "region", label: day.region, icon: "place" as const, options: [{ value: "", label: day.allRegions }, ...regions.map((r) => ({ value: r, label: r }))] }] : []),
        ]}
        exportHref={exportHref}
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
                narrowed ? (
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
                  <th scope="col" className="w-48">
                    {day.consultant}
                  </th>
                  {days.map((d) => (
                    <th key={d} scope="col" className={d === today ? "bg-primary/10 text-primary" : "text-base-content"}>
                      {head(d)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className="align-top">
                      <Link href={`/visits/list?staff=${p.id}`} className="link link-hover flex items-center gap-2.5">
                        <PersonAvatar name={p.name} photoId={null} size="sm" label={false} className="flex-none" />
                        <span className="min-w-0">{p.name}</span>
                      </Link>
                    </th>
                    {days.map((d) => (
                      <td key={d} className={`border-l border-base-200 align-top ${d === today ? "bg-primary/5" : ""}`}>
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
                      {holiday(d) && <span className="font-normal text-secondary"> · {holiday(d)}</span>}
                    </Heading>
                    <List>
                      {items
                        .filter((v) => v.scheduledStart.day === d)
                        .map((v) => (
                          <ListRow key={v.id} className="relative items-center gap-3 px-0 py-2.5">
                            <PersonAvatar name={fullName(v.client)} photoId={null} size="sm" label={false} className="flex-none" />
                            <span className="flex min-w-0 flex-1 flex-col">
                              <Link href={`/visits/${v.id}`} scroll={false} className="link link-hover truncate font-semibold row-link">
                                {fullNames ? fullName(v.client) : clientLabel(v.client, false)}
                              </Link>
                              <span className="truncate text-sm text-secondary"><span className="tabular-nums">{f.clock(v.scheduledStart.time)}</span> · {v.staff.name}</span>
                            </span>
                            {visitStage(v) === "booked" ? <span className="sr-only">{terms.visitStage.booked}</span> : <StateLabel {...stageState(v, lang)} />}
                            <ChevronRight aria-hidden className="size-4 flex-none text-secondary" />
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
      <LateVisits today={today} fullNames={fullNames} />
    </div>
  );
}
