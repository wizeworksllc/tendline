import { ArrivalToast } from "@tendline/ui/alerts";
import Link from "next/link";
import { Badge, Button, Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { SCHEDULE_VIEWS, type CompanyEvent, type ScheduleView, type TimeOff } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { AlertTriangle, CalendarRange, ChevronLeft, ChevronRight, Plus } from "@tendline/ui/icons";
import { LOOK_OF, visitColor } from "@tendline/ui/visit-look";
import { ViewSwitch } from "@tendline/ui/view-switch";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { StateLabel } from "@/components/state-label";
import { addDays, dayParam, daysFrom, mondayOf } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { getDays, scheduleHref, span, type Days } from "./data";
import { Entry, entryOf } from "./entry";
import { ScrollToToday } from "./scroll-to-today";

type Words = Awaited<ReturnType<typeof getWords>>;

export async function generateMetadata() {
  return { title: (await getWords()).t.schedule.title };
}

/** A day of the month shows its first three, then "+2 more" to its week. */
const SHOWN = 3;

/**
 * SCHED-05 (D-91): the person's own visits and facility sessions, by week,
 * month or list, with the company's events and holidays and their days off.
 * Week: one column of days on a phone; from 56rem of page seven columns,
 * Monday to Sunday; stacked, this week opens at today. Month: from 48rem each day lists its first three; under
 * that a day is one link to its week, with its count. The events and days off
 * sit under the days, and beside them from 64rem (80rem for the week, whose
 * seven columns need the room).
 */
export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ view?: string; on?: string; booked?: string; cancelled?: string }> }) {
  const q = await searchParams;
  const [today, words] = await Promise.all([readerToday(), getWords()]);
  const view: ScheduleView = SCHEDULE_VIEWS.find((v) => v === q.view) ?? "week";
  const on = dayParam(q.on) ?? today;
  const { from, to, earlier, later } = span(view, on);
  const days = await getDays(from, to);
  const { t, f } = words;
  const w = t.schedule;
  const period = view === "week" ? w.range(f.label(f.shortDay(from)), f.shortDay(to)) : f.label(f.month(from.slice(0, 7)));
  const here = today >= from && today <= to;
  // SCHED-06: after booking or cancelling, how many visits that was.
  const count = (raw: string | undefined) => (raw && /^\d{1,3}$/.test(raw) ? Number(raw) : 0);
  const booked = count(q.booked);
  const cancelled = count(q.cancelled);
  const bookOn = on >= today ? on : today;

  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} @container flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede
          actions={
            <Button render={<Link href={`/schedule/new?on=${bookOn}`} />} color="primary">
              <Plus aria-hidden />
              {w.book}
            </Button>
          }
        >
          {w.lede}
        </PageLede>
        {(booked > 0 || cancelled > 0) && <ArrivalToast params={["booked", "cancelled"]} title={booked > 0 ? w.booked(booked) : w.cancelled(cancelled)} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={period} className="flex items-center gap-2 max-sm:w-full">
            <Link href={scheduleHref(view, earlier, today)} className="btn btn-square max-sm:size-11" aria-label={view === "week" ? w.earlierWeek : w.earlierMonth}>
              <ChevronLeft aria-hidden className="size-4" />
            </Link>
            <Heading level={2} size={5} className="min-w-0 text-center max-sm:flex-1 sm:min-w-52">{period}</Heading>
            <Link href={scheduleHref(view, later, today)} className="btn btn-square max-sm:size-11" aria-label={view === "week" ? w.laterWeek : w.laterMonth}>
              <ChevronRight aria-hidden className="size-4" />
            </Link>
            {!here && (
              <Link href={scheduleHref(view, today, today)} className="btn max-sm:min-h-11" aria-label={w.now}>{w.today}</Link>
            )}
          </nav>
          <div className="max-sm:w-full">
            <ViewSwitch label={w.views} current={view} views={SCHEDULE_VIEWS.map((v) => ({ key: v, text: w.view[v], href: scheduleHref(v, on, today) }))} link={Link} />
          </div>
        </div>
        <div className={`flex flex-col gap-page ${view === "week" ? "@7xl:grid @7xl:grid-cols-[minmax(0,1fr)_16rem] @7xl:items-start" : "@5xl:grid @5xl:grid-cols-[minmax(0,1fr)_16rem] @5xl:items-start"}`}>
          <div className="min-w-0">
            {view === "week" ? (
              <Week from={from} to={to} today={today} days={days} words={words} />
            ) : view === "month" ? (
              <Month from={from} to={to} today={today} days={days} words={words} period={period} />
            ) : (
              <DayList from={from} to={to} today={today} days={days} words={words} />
            )}
          </div>
          <div className={`grid grid-cols-1 gap-page @2xl:grid-cols-2 ${view === "week" ? "@7xl:grid-cols-1" : "@5xl:grid-cols-1"}`}>
            <Events days={days} words={words} />
            <DaysOff off={days.off} words={words} />
          </div>
        </div>
      </main>
    </>
  );
}

interface ViewProps {
  from: string;
  to: string;
  today: string;
  days: Days;
  words: Words;
}

const offOn = (off: TimeOff[], day: string) => off.some((o) => o.status === "approved" && !o.part && o.firstDay <= day && o.lastDay >= day);

/** The day's marks: a holiday by its name, and the person's own day off. */
function Marks({ day, days, words: { t } }: { day: string; days: Days; words: Words }) {
  const holiday = days.holidays.get(day);
  const off = offOn(days.off, day);
  if (!holiday && !off) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {holiday && <Badge variant="soft" color="warning" size="sm" title={holiday}>{t.schedule.holiday}</Badge>}
      {off && <Badge variant="soft" color="neutral" size="sm">{t.schedule.off}</Badge>}
    </span>
  );
}

function Week({ from, to, today, days, words }: ViewProps) {
  const { t, f } = words;
  return (
    <Card className="overflow-hidden">
    {today >= from && today <= to && <ScrollToToday id="today" />}
    <ol className="grid grid-cols-1 divide-base-300 @max-4xl:divide-y @4xl:grid-cols-7 @4xl:divide-x">
      {daysFrom(from, to).map((d) => {
        const items = days.booked.get(d) ?? [];
        return (
          <li key={d} id={d === today ? "today" : undefined} className={`flex scroll-mt-16 min-w-0 flex-col gap-2 p-4 @4xl:min-h-72 @4xl:p-2 ${d === today ? "bg-primary/10" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Heading level={3} size={6} className={d === today ? "text-primary" : undefined} aria-current={d === today ? "date" : undefined}>
                    <span className="@4xl:hidden">{f.label(f.longDay(d))}</span>
                    <span className="hidden @4xl:inline">{`${f.label(f.weekday(d))} ${Number(d.slice(8))}`}</span>
                  </Heading>
                  <Marks day={d} days={days} words={words} />
                </div>
                {items.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {items.map((b) => <li key={b.kind === "visit" ? b.visit.id : b.session.id} className="min-w-0"><Entry booked={b} words={words} /></li>)}
                  </ul>
                ) : (
                  <p className="text-sm text-secondary">{t.schedule.nothing}</p>
                )}
          </li>
        );
      })}
    </ol>
    </Card>
  );
}

function Month({ from, to, today, days, words, period }: ViewProps & { period: string }) {
  const { t, f } = words;
  const weeks: string[][] = [];
  for (let d = mondayOf(from); d <= to; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return (
    <Card className="@container overflow-hidden">
      <Table size="sm" className="table-fixed" aria-label={t.schedule.monthTable(period)}>
        <thead>
          <tr>
            {weeks[0]!.map((d) => (
              <th key={d} scope="col" className="px-1 text-center @3xl:px-2 @3xl:text-start">{f.label(f.weekday(d))}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((d) => {
                if (d < from || d > to) return <td key={d} aria-hidden className="bg-base-300 p-1 @3xl:p-1.5" />;
                const items = days.booked.get(d) ?? [];
                const name = `${f.label(f.longDay(d))}${d === today ? `, ${t.schedule.today}` : ""}, ${t.schedule.count(items.length)}`;
                const number = d === today ? <Badge color="primary" size="sm" className="tabular-nums">{Number(d.slice(8))}</Badge> : <span className="tabular-nums">{Number(d.slice(8))}</span>;
                const week = scheduleHref("week", d, today);
                return (
                  <td key={d} className={`p-1 align-top @3xl:p-1.5 ${d === today ? "bg-primary/10" : items.length === 0 ? "bg-base-200" : ""}`}>
                    {/* A phone: the day is one link to its week, with its count. */}
                    <Link href={week} className="flex min-h-12 flex-col items-center gap-0.5 rounded-field py-1 font-semibold text-base-content no-underline hover:bg-base-200 @3xl:hidden">
                      <span className="sr-only">{name}</span>
                      <span aria-hidden>{number}</span>
                      <span aria-hidden className={`text-xs ${items.length ? "" : "text-secondary"}`}>{items.length || "–"}</span>
                    </Link>
                    <div className="hidden min-h-24 flex-col gap-1 @3xl:flex">
                      <Link href={week} aria-label={name} className="link link-hover w-fit font-semibold text-base-content no-underline">{number}</Link>
                      <Marks day={d} days={days} words={words} />
                      {items.length > 0 && (
                        <ul className="flex min-w-0 flex-col gap-1 text-sm">
                          {items.slice(0, SHOWN).map((b) => {
                            const e = entryOf(b, words);
                            const whole = [`${e.start} ${e.who}`, e.what, e.says].filter(Boolean).join(", ");
                            return (
                              <li key={e.id} className="min-w-0">
                                <Link href={e.href} aria-label={whole} title={whole} className={`flex min-w-0 items-center gap-1 rounded-field px-1.5 py-0.5 no-underline hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-base-content ${visitColor(e.stage)}`}>
                                  {LOOK_OF[e.stage] === "attention" && <AlertTriangle aria-hidden className="size-3.5 flex-none" />}
                                  <span className="truncate"><span className="tabular-nums">{e.start}</span> {e.who}</span>
                                </Link>
                              </li>
                            );
                          })}
                          {items.length > SHOWN && (
                            <li>
                              <Link href={week} aria-label={`${t.schedule.more(items.length - SHOWN)}, ${f.longDay(d)}`} className="link link-primary font-semibold">{t.schedule.more(items.length - SHOWN)}</Link>
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

/** The month's days that hold something, each under its own heading. */
function DayList({ from, to, today, days, words }: ViewProps) {
  const { t, f } = words;
  const full = daysFrom(from, to).filter((d) => days.booked.has(d));
  if (!full.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={<CalendarRange aria-hidden />} title={t.schedule.nothing} description={t.schedule.nothingText} />
        </CardBody>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {full.map((d) => (
        <section key={d} aria-labelledby={`day-${d}`} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Heading level={3} size={6} id={`day-${d}`}>{d === today ? `${t.schedule.today}, ${f.longDay(d)}` : f.label(f.longDay(d))}</Heading>
            <Marks day={d} days={days} words={words} />
          </div>
          <Card className="overflow-hidden">
            <List aria-labelledby={`day-${d}`}>
              {days.booked.get(d)!.map((b) => {
                const e = entryOf(b, words);
                return (
                  <ListRow key={e.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                      <span className="shrink-0 text-sm text-secondary tabular-nums sm:w-40">{e.range}</span>
                      <span className="flex min-w-0 flex-col">
                        <Link href={e.href} className="row-link font-semibold text-base-content no-underline">{e.who}</Link>
                        <span className="text-sm text-secondary">{e.what}</span>
                      </span>
                    </span>
                    {e.state && <StateLabel {...e.state} />}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                  </ListRow>
                );
              })}
            </List>
          </Card>
        </section>
      ))}
    </div>
  );
}

/** CONTENT-09: the holidays and company events in the days shown, for this person's roles. */
function Events({ days, words: { lang, t, f } }: { days: Days; words: Words }) {
  const w = t.schedule;
  const own = (en: string | null, es: string | null) => (lang === "es" && es ? es : en);
  const time = (e: CompanyEvent) => (e.startsAt ? (e.endsAt ? f.clockRange(e.startsAt, e.endsAt) : f.clock(e.startsAt)) : w.allDay);
  const rows = [
    ...[...days.holidays].map(([day, name]) => ({ key: `h-${day}`, day, title: name, line: w.holiday })),
    ...days.events.map((e) => ({ key: e.id, day: e.day, title: own(e.title, e.titleEs)!, line: [time(e), own(e.place, e.placeEs)].filter(Boolean).join(" · ") })),
  ].sort((a, b) => a.day.localeCompare(b.day));
  return (
    <Card>
      <CardBody className="gap-2">
        <Heading level={2} size={6} id="events">{w.events}</Heading>
        {rows.length ? (
          <ul aria-labelledby="events" className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.key} className="flex flex-col gap-0.5">
                <span className="text-sm text-secondary">{f.label(f.shortDay(r.day))}</span>
                <span className="font-semibold">{r.title}</span>
                <span className="text-sm text-secondary">{r.line}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-secondary">{w.noEvents}</p>
        )}
      </CardBody>
    </Card>
  );
}

/** PTO-04, SCHED-03: the person's own time off in the days shown, and the two ways to change when they work. */
function DaysOff({ off, words: { lang, t, terms, f } }: { off: TimeOff[]; words: Words }) {
  const w = t.schedule;
  const when = (o: TimeOff) =>
    o.part ? `${f.shortDay(o.firstDay)}, ${f.clockRange(o.part.start, o.part.end)}` : o.firstDay === o.lastDay ? f.shortDay(o.firstDay) : hoursWords(lang).off.dayRange(f.shortDay(o.firstDay), f.shortDay(o.lastDay));
  return (
    <Card>
      <CardBody className="gap-2">
        <Heading level={2} size={6} id="off">{w.myOff}</Heading>
        {off.length ? (
          <ul aria-labelledby="off" className="flex flex-col gap-3">
            {off.map((o) => (
              <li key={o.id} className="flex flex-col items-start gap-0.5">
                <span className="font-semibold">{f.label(when(o))}</span>
                <span className="text-sm text-secondary">{timeOffKindName(o.kind, lang)}</span>
                <StateLabel text={terms.timeOffStatus[o.status]} tone={o.status === "approved" ? "ok" : "muted"} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-secondary">{w.noOff}</p>
        )}
        <div className="mt-1 flex flex-col items-start gap-1 text-sm">
          <Link href="/time-off" className="link link-primary inline-flex min-h-11 items-center lg:min-h-0">{w.askOff}</Link>
          <Link href="/settings/hours" className="link link-primary inline-flex min-h-11 items-center lg:min-h-0">{w.changeHours}</Link>
        </div>
      </CardBody>
    </Card>
  );
}
