import Link from "next/link";
import { Alert, AlertActions, AlertDescription, Button, Card, CardBody, EmptyState, Heading, Stat, StatTitle, StatValue } from "@wizeworks/silicaui-react";
import type { MyTime, TimeEntry } from "@tendline/contracts";
import { ChevronLeft, ChevronRight, MousePointerClick, Plus, Undo2 } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { TimeTabs } from "@/app/time/tabs";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { DoneBar } from "@/components/done-bar";
import { addDays } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { timeHref } from "@/lib/time";
import { EntryPanel } from "./entry-panel";
import { HoursList } from "./hours-list";
import { TimeForm } from "./time-form";

/**
 * TIME-01 to TIME-03 (D-101): the Hours tab of Time and mileage. A week of
 * visits and other work by day, with the week's totals. From 1280 px the entry
 * of other work that is open, or the form, is beside the list; under 1280 px
 * each is its own screen. `week`: one day of the week asked for. `open`: an
 * entry of other work. `log`: "new", or an entry to change or fix.
 */
export async function TimeScreen({ week, open, log }: { week?: string; open?: string; log?: string }) {
  const words = await getWords();
  const { t, f } = words;
  const w = t.travel;
  const mine = await read<MyTime>(week ? `/me/time?week=${week}` : "/me/time");
  const wk = mine.week;
  const known = (id: string | undefined): TimeEntry | null => (id ? ([...wk.entries, ...mine.sentBack, ...mine.items].find((e) => e.id === id) ?? null) : null);
  const changing = log && log !== "new" ? known(log) : null;
  const forming = log === "new" || (!!changing && changing.status !== "approved" && !changing.paid);
  const opened = forming ? null : known(open);
  const alone = forming || open !== undefined;
  // The week in the address only when it is not this week.
  const weekParam = wk.monday === wk.current ? null : wk.monday;
  const here = (o: { open?: string; log?: string } = {}) => timeHref({ week: weekParam, ...o });
  const listOnly = alone ? "max-xl:hidden" : "";
  const hours = (m: number) => w.hours(f.number(m / 60, 1));
  const total = wk.visitMinutes + wk.otherMinutes;
  const isNow = wk.monday === wk.current;
  const line = [isNow ? w.weekLine(hours(total)) : w.weekLineThen(hours(total)), mine.sentBack.length && w.sentBackN(mine.sentBack.length)].filter(Boolean).join(" · ");
  const range = w.range(f.monthDay(wk.monday), f.monthDay(addDays(wk.monday, 6)));
  const who = mine.supervisor?.name ?? null;
  const fix = mine.sentBack[0];
  const barTitle = forming ? (changing ? (changing.status === "sent_back" ? w.fixTitle : w.changeTitle) : w.logTitle) : w.entry;
  const cancelHref = changing && changing.status !== "sent_back" ? here({ open: changing.id }) : here();

  return (
    <>
      <AppBar
        {...(alone ? { start: <span className="xl:hidden"><BackLink href={cancelHref} label={forming ? w.cancel : w.back} /></span> } : {})}
        title={
          alone ? (
            <>
              <span className="xl:hidden">{barTitle}</span>
              <span className="max-xl:hidden">{w.tabs}</span>
            </>
          ) : (
            w.tabs
          )
        }
        sync
      />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:gap-5 lg:pb-12 ${alone ? "pb-36" : "pb-28"}`}>
        <div className={`flex flex-col gap-3 ${listOnly}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-secondary">{line}</p>
            {mine.kinds.length > 0 && (
              <Link href={here({ log: "new" })} className="btn btn-primary max-sm:w-full">
                <Plus aria-hidden />
                {w.logTitle}
              </Link>
            )}
          </div>
          <TimeTabs current="time" t={t} sentBack={mine.sentBack.length} />
        </div>
        <div className={`contents ${listOnly}`}>
          <DoneBar label={w.open} />
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(24rem,1fr)_minmax(0,1.6fr)]">
          <div className={`flex min-w-0 flex-col gap-4 ${listOnly}`}>
            <nav aria-label={w.weekNav} className="flex items-center gap-2">
              {wk.monday > wk.first ? (
                <Link href={timeHref({ week: addDays(wk.monday, -7) })} className="btn btn-square max-sm:size-11" aria-label={w.weekBefore}>
                  <ChevronLeft aria-hidden className="size-4" />
                </Link>
              ) : (
                <span aria-hidden className="size-11" />
              )}
              <Heading level={2} size={5} className="min-w-44 text-center max-sm:flex-1">{isNow ? w.thisWeekRange(range) : range}</Heading>
              {!isNow ? (
                <Link href={timeHref({ week: addDays(wk.monday, 7) === wk.current ? null : addDays(wk.monday, 7) })} className="btn btn-square max-sm:size-11" aria-label={w.weekAfter}>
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
            {fix && !forming && (
              <Alert color="warning" variant="soft" className="items-center">
                <Undo2 aria-hidden />
                <AlertDescription className="font-semibold">{w.sentBackBar(who, mine.sentBack.length)}</AlertDescription>
                <AlertActions>
                  <Button render={<Link href={timeHref({ week: fix.day, log: fix.id })} />}>{w.fixIt}</Button>
                </AlertActions>
              </Alert>
            )}
            <HoursList week={wk} today={mine.today} shown={opened?.id ?? changing?.id ?? null} href={here} words={words} />
          </div>
          {forming ? (
            <section aria-label={barTitle} className="min-w-0">
              <TimeForm kinds={mine.kinds} clients={mine.clients} today={mine.today} thisWeek={wk.current} entry={changing} supervisor={who} cancelHref={cancelHref} />
            </section>
          ) : opened ? (
            <section aria-label={w.entry} className="min-w-0">
              <EntryPanel entry={opened} supervisor={who} changeHref={here({ log: opened.id })} words={words} />
            </section>
          ) : (
            <Card className={alone ? "" : "max-xl:hidden"}>
              <CardBody>
                <EmptyState icon={<MousePointerClick aria-hidden />} title={w.pickOne} description={w.pickOneText} />
              </CardBody>
            </Card>
          )}
        </div>
      </main>
    </>
  );
}
