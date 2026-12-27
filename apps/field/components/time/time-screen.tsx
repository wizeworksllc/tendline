import { PageAlerts } from "@tendline/ui/alerts";
import Link from "next/link";
import { Heading, Stat, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { MyTime } from "@tendline/contracts";
import { ChevronLeft, ChevronRight, Plus } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { TimeTabs } from "@/app/time/tabs";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { addDays } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { entryFormHref, timeHref } from "@/lib/time";
import { HoursList } from "./hours-list";

/**
 * TIME-01 to TIME-03 (D-101): the Hours tab of Time and mileage. A week of
 * visits and other work by day, with the week's totals. An entry
 * of other work opens beside it in the side panel, and logging time is a modal (D-152).
 * `week`: one day of the week asked for.
 */
export async function TimeScreen({ week }: { week?: string }) {
  const words = await getWords();
  const { t, f } = words;
  const w = t.travel;
  const mine = await read<MyTime>(week ? `/me/time?week=${week}` : "/me/time");
  const wk = mine.week;
  // The week in the address only when it is not this week.
  const weekParam = wk.monday === wk.current ? null : wk.monday;
  const hours = (m: number) => w.hours(f.number(m / 60, 1));
  const total = wk.visitMinutes + wk.otherMinutes;
  const isNow = wk.monday === wk.current;
  const line = [isNow ? w.weekLine(hours(total)) : w.weekLineThen(hours(total)), mine.sentBack.length && w.sentBackN(mine.sentBack.length)].filter(Boolean).join(" · ");
  const range = w.range(f.monthDay(wk.monday), f.monthDay(addDays(wk.monday, 6)));
  const who = mine.supervisor?.name ?? null;
  const fix = mine.sentBack[0];

  return (
    <>
      <AppBar title={w.tabs} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        <div className="flex flex-col gap-3">
          <PageLede
            actions={
              mine.kinds.length > 0 && (
                <Link href={entryFormHref(null)} className="btn btn-primary">
                  <Plus aria-hidden />
                  {w.logTitle}
                </Link>
              )
            }
          >
            {line}
          </PageLede>
          <TimeTabs current="time" t={t} sentBack={mine.sentBack.length} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
            <nav aria-label={w.weekNav} className="flex items-center gap-2">
              {wk.monday > wk.first ? (
                <Link href={timeHref(addDays(wk.monday, -7))} className="btn btn-square max-sm:size-11" aria-label={w.weekBefore}>
                  <ChevronLeft aria-hidden className="size-4" />
                </Link>
              ) : (
                <span aria-hidden className="size-11" />
              )}
              <Heading level={2} size={5} className="min-w-44 text-center max-sm:flex-1">{isNow ? w.thisWeekRange(range) : range}</Heading>
              {!isNow ? (
                <Link href={timeHref(addDays(wk.monday, 7) === wk.current ? null : addDays(wk.monday, 7))} className="btn btn-square max-sm:size-11" aria-label={w.weekAfter}>
                  <ChevronRight aria-hidden className="size-4" />
                </Link>
              ) : (
                <span aria-hidden className="size-11" />
              )}
            </nav>
            <StatStrip label={range}>
              <Stat>
                <StatTitle>{w.visitTime}</StatTitle>
                <StatValue className="tabular-nums">{hours(wk.visitMinutes)}</StatValue>
              </Stat>
              <Stat>
                <StatTitle>{w.otherTime}</StatTitle>
                <StatValue className="tabular-nums">{hours(wk.otherMinutes)}</StatValue>
              </Stat>
              <Stat>
                <StatTitle>{w.total}</StatTitle>
                <StatValue className="tabular-nums">{hours(total)}</StatValue>
              </Stat>
            </StatStrip>
            {fix && (
              <PageAlerts
                name="time"
                groups={[
                  {
                    key: "back",
                    title: w.sentBackBar(who, mine.sentBack.length),
                    tone: "warning",
                    ids: mine.sentBack.map((e) => e.id),
                    over: true,
                    items: mine.sentBack.map((e) => ({
                      id: e.id,
                      title: f.shortDay(e.day),
                      text: e.decided?.note ?? f.clockRange(e.start, e.end),
                      act: { label: w.fixIt, href: entryFormHref(e.id, e.day) },
                    })),
                  },
                ]}
              />
            )}
            <HoursList week={wk} weekParam={weekParam} today={mine.today} words={words} />
        </div>
      </main>
    </>
  );
}
