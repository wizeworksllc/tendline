import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { clickableCardClasses } from "@wizeworks/silicaui-react/server";
import { Moon } from "@tendline/ui/icons";
import { dayOfWeek, label, weekday } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { dayParam, type Place } from "./place";
import { RosterFrame } from "./roster-frame";
import { rosterFor } from "./roster";
import { shiftHref, ShiftRow } from "./shift-row";
import { shiftName, shortWhen } from "./shift-text";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

/**
 * PORTAL-04: the house manager's shift roster, Monday to Sunday: where Shifts opens at every width. From 56rem of
 * page, as the staff Week: one row per person, one column per day, each shift a card that opens it, today's column
 * marked; a cell says the times short, "11 PM – 7 AM" with a moon when the end is the next day, on one line or two,
 * and the link names the full times. Under that one card a day, Monday first, two or three across on a tablet and one under the other on a
 * phone, so a phone reads the week as a list of days; a day with no one on it says so. `?from=` is the address the
 * roster had before the views (PORTAL-04, before the Month, Day and List views), kept for links already out there.
 */
export default async function ShiftsPage({ searchParams }: { searchParams: Promise<{ on?: string; from?: string }> }) {
  const me = await signedIn();
  const q = await searchParams;
  const [{ lang, t }, today] = await Promise.all([words(me), readerToday()]);
  const on = dayParam(q.on) ?? dayParam(q.from) ?? today;
  const roster = await rosterFor(on);
  const place: Place = { view: "week", on };
  const several = roster.facilities.length > 1;
  const placeOf = (id: string) => (several ? roster.facilities.find((f) => f.id === id)?.name : undefined);
  const period = `${label(weekday(roster.days[0]!, lang), lang)} – ${weekday(roster.days[6]!, lang)}`;
  const onDay = (day: string) => roster.shifts.filter((s) => s.start.day === day);
  const people = [...new Map(roster.shifts.filter((s) => roster.days.includes(s.start.day)).map((s) => [s.personId, s.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const todayBadge = (
    <Badge color="primary" variant="soft" size="sm">
      {t.today}
    </Badge>
  );

  return (
    <RosterFrame place={place} roster={roster} period={period} onNow lang={lang} t={t}>
      <div className="@container">
        {people.length > 0 && (
          <Card className="hidden @4xl:block">
            <Table size="sm" className="table-fixed" aria-label={t.weekTable(period)}>
              <thead>
                <tr>
                  <th scope="col" className="w-36">
                    <span className="sr-only">{t.shiftPerson}</span>
                  </th>
                  {roster.days.map((d) => (
                    <th key={d} scope="col" className={d === roster.today ? "bg-primary/10 text-base-content" : undefined}>
                      <span className="flex flex-wrap items-center gap-1">
                        {label(dayOfWeek(d, lang), lang)} {Number(d.slice(8))}
                        {d === roster.today && todayBadge}
                      </span>
                      {onDay(d).length === 0 && <span className="block font-normal text-secondary">{t.noShifts}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map(([id, name]) => (
                  <tr key={id}>
                    <th scope="row" className="align-top font-semibold">{name}</th>
                    {roster.days.map((d) => (
                      <td key={d} className="align-top">
                        <div className="flex flex-col gap-1.5">
                          {onDay(d)
                            .filter((s) => s.personId === id)
                            .map((s) => {
                              const when = shortWhen(s, lang);
                              const home = placeOf(s.facilityId);
                              return (
                                <Link
                                  key={s.id}
                                  href={shiftHref(s, place)}
                                  aria-label={home ? `${shiftName(s, lang, t)}, ${home}` : shiftName(s, lang, t)}
                                  className={clickableCardClasses({ className: "no-underline" })}
                                >
                                  <span className="flex flex-col px-2 py-1.5 text-sm tabular-nums">
                                    <span className="flex flex-wrap items-center gap-x-1">
                                      <span className="whitespace-nowrap">{when.from} –</span>
                                      <span className="flex items-center gap-1 whitespace-nowrap">
                                        {when.to}
                                        {when.nextDay && <Moon aria-hidden className="size-4 text-secondary" />}
                                      </span>
                                    </span>
                                    {home && <span className="truncate text-secondary">{home}</span>}
                                  </span>
                                </Link>
                              );
                            })}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}

        <div className={`grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3 ${people.length > 0 ? "@4xl:hidden" : ""}`}>
          {roster.days.map((day) => {
            const shifts = onDay(day);
            const isToday = day === roster.today;
            return (
              <Card key={day} className={isToday ? "border-primary" : undefined}>
                <CardBody className="gap-2">
                  <div className="flex items-center gap-2">
                    <Heading level={2} size={6}>{label(weekday(day, lang), lang)}</Heading>
                    {isToday && todayBadge}
                  </div>
                  {shifts.length === 0 ? (
                    <p className="text-sm text-secondary">{t.noShifts}</p>
                  ) : (
                    <ul className="flex flex-col">
                      {shifts.map((s) => (
                        <li key={s.id} className="border-t border-base-300 first:border-t-0">
                          <ShiftRow s={s} place={place} facility={placeOf(s.facilityId)} lang={lang} t={t} />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      </div>
    </RosterFrame>
  );
}
