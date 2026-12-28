import Link from "next/link";
import { Badge, Card, CardBody, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import type { CompanyEvent, TimeOff } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { AlertTriangle, ChevronRight } from "@tendline/ui/icons";
import { LOOK_OF, visitColor } from "@tendline/ui/visit-look";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { addDays, daysFrom, mondayOf } from "@/lib/days";
import { getWords } from "@/lib/lang";
import type { Booked, Days } from "./calendar-data";
import { Entry, entryOf } from "./entry";
import { ScrollToToday } from "./scroll-to-today";

type Words = Awaited<ReturnType<typeof getWords>>;

/** A day of the month shows its first three, then "+2 more" to its week. */
const SHOWN = 3;

interface ViewProps {
  /** The address of a day's week, with the filters kept. */
  weekOf: (day: string) => string;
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

/** Seven columns where there is room; else a heading and a card of rows for each day, as on a phone. */
export function Week({ from, to, today, days, words }: ViewProps) {
  const { t, f } = words;
  const all = daysFrom(from, to);
  return (
    <>
      <Card className="overflow-hidden @max-4xl:hidden">
        <ol className="grid grid-cols-7 divide-x divide-base-300">
          {all.map((d) => {
            const items = days.booked.get(d) ?? [];
            return (
              <li key={d} className={`flex min-h-72 min-w-0 flex-col gap-2 p-2 ${d === today ? "bg-primary/10" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Heading level={2} size={6} className={d === today ? "text-primary" : undefined} aria-current={d === today ? "date" : undefined}>
                    {`${f.label(f.weekday(d))} ${Number(d.slice(8))}`}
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
      <div className="flex flex-col gap-4 @4xl:hidden">
        {today >= from && today <= to && <ScrollToToday id="today" />}
        {all.map((d) => (
          <section key={d} id={d === today ? "today" : undefined} aria-labelledby={`day-${d}`} className="flex scroll-mt-20 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Heading level={2} size={6} id={`day-${d}`} aria-current={d === today ? "date" : undefined}>{d === today ? `${t.schedule.today}, ${f.shortDay(d)}` : f.label(f.shortDay(d))}</Heading>
              <Marks day={d} days={days} words={words} />
            </div>
            {days.booked.has(d) ? (
              <Card className="overflow-hidden">
                <List aria-labelledby={`day-${d}`}>
                  {days.booked.get(d)!.map((b) => {
                    const e = entryOf(b, words);
                    return (
                      <ListRow key={e.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3">
                        <PersonAvatar name={e.who} size="sm" label={false} className="flex-none" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <Link href={e.href} scroll={false} className="row-link truncate font-semibold text-base-content no-underline">{e.who}</Link>
                          <span className="text-sm text-secondary tabular-nums">{e.range}</span>
                        </span>
                        {e.state && <StateLabel {...e.state} />}
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                      </ListRow>
                    );
                  })}
                </List>
              </Card>
            ) : (
              <p className="text-sm text-secondary">{t.schedule.nothing}</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * Mon to Sun. From 48rem each day lists its first three; under that a day is one link to its week, with how many it has,
 * orange when one needs a log or a fix.
 */
export function Month({ from, to, today, days, words, period, weekOf, needs }: ViewProps & { period: string; needs: (b: Booked) => boolean }) {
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
                if (d < from || d > to) return <td key={d} aria-hidden className="bg-base-200 p-1 @3xl:p-1.5" />;
                const items = days.booked.get(d) ?? [];
                const owed = items.some(needs);
                const name = `${f.label(f.longDay(d))}${d === today ? `, ${t.schedule.today}` : ""}, ${t.schedule.count(items.length)}${owed ? `, ${t.schedule.due(items.filter(needs).length)}` : ""}`;
                const number = <span className={`tabular-nums ${d === today ? "text-primary" : ""}`}>{Number(d.slice(8))}</span>;
                const week = weekOf(d);
                return (
                  <td key={d} className={`p-1 align-top @3xl:p-1.5 ${d === today ? "bg-primary/10" : ""}`}>
                    {/* A phone: the day is one link to its week, with its count. */}
                    <Link href={week} className="flex min-h-12 flex-col items-center gap-0.5 rounded-field py-1 font-semibold text-base-content no-underline hover:bg-base-200 @3xl:hidden">
                      <span className="sr-only">{name}</span>
                      <span aria-hidden>{number}</span>
                      {items.length > 0 && <span aria-hidden className={`grid size-6 place-items-center rounded-full text-xs tabular-nums ${visitColor(owed ? "log" : "booked")}`}>{items.length}</span>}
                    </Link>
                    <div className="hidden min-h-24 flex-col gap-1 @3xl:flex">
                      <Link href={week} aria-label={name} className="link link-hover w-fit font-semibold text-base-content no-underline">{number}</Link>
                      <Marks day={d} days={days} words={words} />
                      {items.length > 0 && (
                        <ul className="flex min-w-0 flex-col gap-1 text-sm">
                          {items.slice(0, SHOWN).map((b) => {
                            const e = entryOf(b, words);
                            const whole = [`${e.start.split("\u00a0")[0]} ${e.who}`, e.what, e.says].filter(Boolean).join(", ");
                            return (
                              <li key={e.id} className="min-w-0">
                                <Link href={e.href} scroll={false} aria-label={whole} title={whole} className={`flex min-w-0 items-center gap-1 rounded-field px-1.5 py-0.5 no-underline hover:brightness-97 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-base-content ${visitColor(e.stage)}`}>
                                  {LOOK_OF[e.stage] === "attention" && <AlertTriangle aria-hidden className="size-3.5 flex-none" />}
                                  <span className="truncate"><span className="tabular-nums">{e.start.split("\u00a0")[0]}</span> {e.who}</span>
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

/** CONTENT-09: the holidays and company events in the days shown, for this person's roles. */
export function Events({ days, words: { lang, t, f } }: { days: Days; words: Words }) {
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
export function DaysOff({ off, words: { lang, t, terms, f } }: { off: TimeOff[]; words: Words }) {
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
