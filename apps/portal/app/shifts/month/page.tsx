import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Table } from "@wizeworks/silicaui-react";
import type { PortalShift } from "@tendline/contracts";
import { dayOfWeek, label, monthName, shortClock, weekday } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { addDays, dayParam, mondayOf, monthEnd, monthStart, placeHref, type Place } from "../place";
import { RosterFrame } from "../roster-frame";
import { rosterFor } from "../roster";
import { shiftHref } from "../shift-row";
import { firstName, shiftName } from "../shift-text";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

/** A day shows its first three shifts, then "+2 more" to the day. */
const SHOWN = 3;

/**
 * PORTAL-04: a month of the roster, Monday to Sunday, so a day with no one on shift stands out. From 48rem of grid
 * each day lists its first three shifts (the start short and the first name, "7 AM Itzel", each opening the shift
 * and named in full), then "+2 more", which opens the day; a day with none shows a quiet dash on a grey ground
 * ("No shifts" to a screen reader). Under that a day is too narrow for names, so the whole day is one link to its Day
 * view, with how many shifts it has; an empty day shows the dash on the grey ground. Today's number is marked. Days
 * of the months either side are blank and a shade darker, with no number.
 */
export default async function ShiftsMonthPage({ searchParams }: { searchParams: Promise<{ on?: string }> }) {
  const me = await signedIn();
  const [{ lang, t }, today] = await Promise.all([words(me), readerToday()]);
  const on = dayParam((await searchParams).on) ?? today;
  const [first, last] = [monthStart(on), monthEnd(on)];
  const roster = await rosterFor(first, last);
  const place: Place = { view: "month", on };
  const month = label(monthName(on, lang), lang);
  const byDay = new Map<string, PortalShift[]>();
  for (const s of roster.shifts) byDay.set(s.start.day, [...(byDay.get(s.start.day) ?? []), s]);
  const weeks: string[][] = [];
  for (let d = mondayOf(first); d <= last; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  const dayHref = (day: string) => placeHref({ view: "day", on: day }, roster.today);

  return (
    <RosterFrame place={place} roster={roster} period={month} onNow={false} lang={lang} t={t}>
      <Card className="@container overflow-hidden">
        <Table size="sm" className="table-fixed" aria-label={t.monthTable(month)}>
          <thead>
            <tr>
              {weeks[0]!.map((d) => (
                <th key={d} scope="col" className="px-1 text-center @3xl:px-2 @3xl:text-start">
                  {label(dayOfWeek(d, lang), lang)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((d) => {
                  if (d < first || d > last) return <td key={d} aria-hidden className="bg-base-300 p-1 @3xl:p-1.5" />;
                  const shifts = byDay.get(d) ?? [];
                  const isToday = d === roster.today;
                  const date = label(weekday(d, lang), lang);
                  const named = `${date}${isToday ? `, ${t.today}` : ""}, ${t.shiftCount(shifts.length)}`;
                  const number = isToday ? (
                    <Badge color="primary" size="sm" className="tabular-nums">{Number(d.slice(8))}</Badge>
                  ) : (
                    <span className="tabular-nums">{Number(d.slice(8))}</span>
                  );
                  return (
                    <td key={d} className={`p-1 align-top @3xl:p-1.5 ${isToday ? "bg-primary/10" : shifts.length === 0 ? "bg-base-200" : ""}`}>
                      {/* A phone: the day is one link to its Day view, with its count. */}
                      <Link href={dayHref(d)} aria-label={named} className="flex min-h-12 flex-col items-center gap-0.5 rounded-field py-1 font-semibold text-base-content no-underline hover:bg-base-200 @3xl:hidden">
                        {number}
                        <span aria-hidden className={`text-xs ${shifts.length ? "" : "text-secondary"}`}>{shifts.length || "–"}</span>
                      </Link>
                      {/* With room: the number opens the day, then the first three shifts and "+2 more". */}
                      <div className="hidden min-h-24 flex-col gap-1 @3xl:flex">
                        <Link href={dayHref(d)} aria-label={named} className="link link-hover w-fit font-semibold text-base-content no-underline">
                          {number}
                        </Link>
                        {shifts.length === 0 ? (
                          <span className="text-sm text-secondary">
                            <span aria-hidden>–</span>
                            <span className="sr-only">{t.noShifts}</span>
                          </span>
                        ) : (
                          <ul className="flex min-w-0 flex-col gap-0.5 text-sm">
                            {shifts.slice(0, SHOWN).map((s) => (
                              <li key={s.id} className="min-w-0">
                                <Link href={shiftHref(s, place)} aria-label={shiftName(s, lang, t)} title={shiftName(s, lang, t)} className="link link-hover block truncate text-base-content no-underline">
                                  <span className="tabular-nums text-secondary">{shortClock(s.start.time, lang)}</span> {firstName(s.name)}
                                </Link>
                              </li>
                            ))}
                            {shifts.length > SHOWN && (
                              <li>
                                <Link href={dayHref(d)} aria-label={`${t.moreShifts(shifts.length - SHOWN)}, ${date}`} className="link link-primary font-semibold">
                                  {t.moreShifts(shifts.length - SHOWN)}
                                </Link>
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
    </RosterFrame>
  );
}
