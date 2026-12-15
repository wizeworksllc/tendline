import type { Metadata } from "next";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { CalendarDays } from "@tendline/ui/icons";
import { label, weekday } from "@/lib/format";
import { words } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";
import { dayParam, type Place } from "../place";
import { RosterFrame } from "../roster-frame";
import { rosterFor } from "../roster";
import { ShiftRow } from "../shift-row";
import { dayParts } from "./day-parts";
import { DayTimeline } from "./day-timeline";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await words(await signedIn());
  return { title: t.rosterTitle };
}

/**
 * PORTAL-04: one day of the roster, in time order: the shifts that start on it, and first a night shift from the day
 * before that runs into it ("From Sun"), so the early hours show who covers them. Month, Week and List still count a
 * shift on the day it starts. On today the line under the title says who is on shift now. From 42rem of page a
 * timeline shows the day from midnight to midnight above the list, as the staff Visits day.
 */
export default async function ShiftsDayPage({ searchParams }: { searchParams: Promise<{ on?: string }> }) {
  const me = await signedIn();
  const [{ lang, t }, today] = await Promise.all([words(me), readerToday()]);
  const on = dayParam((await searchParams).on) ?? today;
  const roster = await rosterFor(on, on);
  const place: Place = { view: "day", on };
  const several = roster.facilities.length > 1;
  const placeOf = (id: string) => (several ? roster.facilities.find((f) => f.id === id)?.name : undefined);
  const date = label(weekday(on, lang), lang);
  const parts = dayParts(roster.shifts, on);

  return (
    <RosterFrame place={place} roster={roster} period={date} onNow={on === roster.today} lang={lang} t={t}>
      {parts.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState icon={<CalendarDays aria-hidden />} title={t.noShiftsOn(date)} description={t.noShiftsText} />
          </CardBody>
        </Card>
      ) : (
        <div className="@container flex flex-col gap-4">
          <DayTimeline parts={parts} day={on} today={roster.today} place={place} lang={lang} t={t} />
          <Card>
            <CardBody className="py-1">
              <ul className="flex flex-col">
                {parts.map(({ shift: s, carried }) => (
                  <li key={s.id} className="border-t border-base-300 first:border-t-0">
                    <ShiftRow s={s} place={place} facility={placeOf(s.facilityId)} carried={carried} lang={lang} t={t} />
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </div>
      )}
    </RosterFrame>
  );
}
