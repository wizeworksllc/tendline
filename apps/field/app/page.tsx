import Link from "next/link";
import { Button, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { MyDay, MySession } from "@tendline/contracts";
import { Clock, ShieldAlert } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { OutboxNotice } from "@/components/outbox-sync";
import { TenantTile } from "@/components/tenant-tile";
import { DayLine } from "@/components/today/day-line";
import { NoticesButton } from "@/components/today/notices-button";
import { DueCard, NewsCard, NextDaysCard, ToSubmitCard, OnCallCard, ROWS_SHOWN, WeekCard } from "@/components/today/side-cards";
import { TopCard, type UnderWay } from "@/components/today/top-card";
import { getBranding } from "@/lib/api";
import { addDays, daysFrom } from "@/lib/days";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { dayEnd, dayStops, dueSoon, nextDays, visitsToSubmit, topStop, type Stop } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { getMyContent } from "./library/data";
import { getNotifications } from "./notifications/data";
import { getDays } from "./schedule/data";
import { getMyTasks } from "./tasks/data";
import { getMyTraining } from "./training/data";

export async function generateMetadata() {
  const [w, branding] = await Promise.all([getWords(), getBranding()]);
  const title = w.t.home.title;
  // The layout's "%s | Agency" template skips a page in its own segment, so Today writes the whole title.
  return { title: { absolute: branding ? `${title} | ${branding.displayName}` : title } };
}

/** Next days looks this far ahead. */
const LOOK_AHEAD_DAYS = 14;

/** Since when the person is at the stop under way, and what the visit has recorded so far. */
async function underWayAt(stop: Stop | undefined): Promise<UnderWay | null> {
  if (stop?.state !== "now") return null;
  if (stop.kind === "session") return { minutes: (await read<MySession>(`/me/facility-sessions/${stop.id}`)).minutesSoFar ?? 0, goals: [], behaviors: [] };
  const mine = await myVisit(stop.id);
  return { minutes: mine.minutesSoFar ?? 0, goals: mine.goals, behaviors: mine.behaviors };
}

/**
 * VISIT-01 (D-92): the consultant's day. First the stop to act on, then the
 * whole day as one time line, then what else waits: notes to finish, work due
 * soon, the on-call shift, the next days, the week and the agency's news.
 */
export default async function TodayPage() {
  const day = await read<MyDay>("/me/day");
  const from = addDays(day.today, 1);
  const to = addDays(day.today, LOOK_AHEAD_DAYS);
  const stops = dayStops(day);
  const top = topStop(day, stops);
  const [branding, training, notices, news, tasks, ahead, underWay, words] = await Promise.all([
    getBranding(),
    getMyTraining(),
    getNotifications(),
    getMyContent(),
    getMyTasks("todo"),
    getDays(from, to),
    underWayAt(top),
    getWords(),
  ]);
  const { t, f } = words;
  const w = t.home;
  const owed = visitsToSubmit(day);
  const due = dueSoon(tasks.items, day.today);
  const course = training.items.find((c) => !c.completedOn);
  // A day with no work has the room for one more.
  const coming = nextDays(daysFrom(from, to), ahead, stops.length ? ROWS_SHOWN : ROWS_SHOWN + 1);

  const summary = w.summary(day.visits.length, day.sessions.length);
  const lede = !stops.length ? w.noWork : stops.some((s) => s.state === "now" || s.state === "later") ? w.finishAt(summary, f.clock(dayEnd(stops)!.time)) : w.allDone(summary);

  const topCard = top ? (
    <TopCard stop={top} today={day.today} underWay={underWay} crisisLine={branding!.crisisLineNumber} words={words} />
  ) : (
    <Card>
      <CardBody>
        <EmptyState size="sm" title={w.noVisits} description={w.noVisitsText} />
      </CardBody>
    </Card>
  );
  const toSubmitCard = owed.length > 0 && <ToSubmitCard owed={owed} day={day} words={words} />;
  const dueCard = (due.length > 0 || course) && <DueCard tasks={due} course={course} today={day.today} words={words} />;
  const nextCard = coming.length > 0 && <NextDaysCard days={coming} words={words} />;

  return (
    <>
      <AppBar
        mark={<TenantTile branding={branding!} />}
        title={
          // A phone shows the short day, so a long Spanish date and the icons all fit at 360 px.
          <>
            <span className="sm:hidden">{f.label(f.shortDay(day.today))}</span>
            <span className="hidden sm:inline">{f.label(f.longDay(day.today))}</span>
          </>
        }
        end={
          <span className="hidden gap-2.5 lg:flex">
            <Button render={<Link href="/incidents?report=new" />}>
              <ShieldAlert aria-hidden />
              {w.reportIncident}
            </Button>
            <Button render={<Link href="/time" />}>
              <Clock aria-hidden />
              {w.logTime}
            </Button>
          </span>
        }
        tools={<NoticesButton unread={notices.unread} label={w.notices(notices.unread)} />}
        sync
      />
      <main className={`${PAGE} @container flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="-mt-1 text-sm text-secondary lg:-mt-5 lg:text-base">{lede}</p>
        <OutboxNotice />
        {/* A narrow page reads one column, in the order below (the order-* classes): the stop to act on, the day, notes,
            due soon, on call, next days, the week, news. From 40rem the stop takes the full width over two even columns.
            From 56rem the day has the wide column and the rest a side column beside both. */}
        <div className="flex flex-col gap-4 @min-[40rem]:grid @min-[40rem]:grid-cols-2 @min-[40rem]:items-start @min-[40rem]:gap-5 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:grid-rows-[auto_1fr]">
          <div className="order-1 @min-[40rem]:order-none @min-[40rem]:col-span-2 @4xl:col-span-1">{topCard}</div>
          <div className={`${COLUMN} @4xl:col-start-1 @4xl:row-start-2`}>
            {stops.length > 0 ? (
              <>
                <div className="order-2"><DayLine stops={stops} next={top?.state === "later" ? top.id : undefined} words={words} /></div>
                {nextCard && <div className="order-6">{nextCard}</div>}
              </>
            ) : (
              <>
                {toSubmitCard && <div className="order-3">{toSubmitCard}</div>}
                {dueCard && <div className="order-4">{dueCard}</div>}
              </>
            )}
          </div>
          <div className={`${COLUMN} @4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1`}>
            {stops.length > 0 ? (
              <>
                {toSubmitCard && <div className="order-3">{toSubmitCard}</div>}
                {dueCard && <div className="order-4">{dueCard}</div>}
              </>
            ) : (
              nextCard && <div className="order-5">{nextCard}</div>
            )}
            {day.onCall && <div className="order-5"><OnCallCard shift={day.onCall} today={day.today} words={words} /></div>}
            <div className="order-7"><WeekCard week={day.week} words={words} /></div>
            {news && news.cards.length > 0 && <div className="order-8"><NewsCard news={news} agency={branding!.displayName} words={words} /></div>}
          </div>
        </div>
      </main>
    </>
  );
}

/** On a narrow page the two columns are one list; wider, each is its own column. */
const COLUMN = "contents @min-[40rem]:flex @min-[40rem]:min-w-0 @min-[40rem]:flex-col @min-[40rem]:gap-5";
