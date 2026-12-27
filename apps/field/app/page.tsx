import Link from "next/link";
import { Suspense } from "react";
import { Button, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { MyDay, MySession } from "@tendline/contracts";
import { Clock, ShieldAlert } from "@tendline/ui/icons";
import { StatStrip } from "@tendline/ui/stat-strip";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { HomeNumber, HomePanelLoading, HomePanels, PANEL_ROWS } from "@/components/home-parts";
import { OutboxNotice } from "@/components/outbox-sync";
import { TenantTile } from "@/components/tenant-tile";
import { DayLine } from "@/components/today/day-line";
import { NoticesButton } from "@/components/today/notices-button";
import { DueSoonPanel, NewsPanel, NextDaysPanel, OnCallPanel, TodayTodo } from "@/components/today/panels";
import { TopCard, type UnderWay } from "@/components/today/top-card";
import { getBranding } from "@/lib/api";
import { addDays } from "@/lib/days";
import { reportHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { dayEnd, dayStops, visitsToSubmit, topStop, type Stop } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { getMyContent } from "./library/data";
import { getNotifications } from "./notifications/data";
import { getDays } from "./schedule/data";
import { getMyTasks } from "./tasks/data";
import { getMyTraining } from "./training/data";
import { BAR_ACTIONS } from "@/lib/title";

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

/** A panel's own data, started before the page waits on the rest. Marked handled here; the panel that awaits it still gets the error. */
function started<T>(p: Promise<T>): Promise<T> {
  p.catch(() => undefined);
  return p;
}

/**
 * VISIT-01 (D-92), D-132 (the home page standard): the consultant's day. The
 * title with the date and what the day holds; To do (service logs to fix or
 * submit, tasks overdue or due today); the stop to act on, with Check in; the
 * day's and week's numbers; then the panels: the whole day as one time line,
 * due soon, the on-call shift, the next days and the agency's news. A panel
 * whose data is its own loads on its own Suspense.
 */
export default async function TodayPage({ searchParams }: { searchParams: Promise<{ todo?: string }> }) {
  const [day, asked] = await Promise.all([read<MyDay>("/me/day"), searchParams]);
  const from = addDays(day.today, 1);
  const to = addDays(day.today, LOOK_AHEAD_DAYS);
  const stops = dayStops(day);
  const top = topStop(day, stops);
  const data = {
    tasks: started(getMyTasks("todo", { size: "100" })),
    training: started(getMyTraining()),
    news: started(getMyContent()),
    ahead: started(getDays(from, to)),
  };
  const [branding, notices, underWay, words] = await Promise.all([getBranding(), getNotifications(), underWayAt(top), getWords()]);
  const { t, f } = words;
  const w = t.home;
  const owed = visitsToSubmit(day);
  const hours = (minutes: number) => f.number(minutes / 60, 1);

  const summary = w.summary(day.visits.length, day.sessions.length);
  const lede = !stops.length ? w.noWork : stops.some((s) => s.state === "now" || s.state === "later") ? w.finishAt(summary, f.clock(dayEnd(stops)!.time)) : w.allDone(summary);
  const loading = <HomePanelLoading rows={PANEL_ROWS} label={w.loading} />;

  return (
    <>
      <AppBar
        mark={<TenantTile branding={branding!} />}
        title={w.title}
        end={
          <span className={`hidden gap-2.5 lg:flex ${BAR_ACTIONS}`}>
            <Button render={<Link href={reportHref()} scroll={false} />}>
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
      <main className={`${PAGE} @container flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede>{w.dated(f.label(f.longDay(day.today)), lede)}</PageLede>
        <OutboxNotice />

        <Suspense fallback={<HomePanelLoading rows={2} label={t.homeParts.todo} />}>
          <TodayTodo day={day} tasks={data.tasks} expanded={asked.todo === "all"} words={words} />
        </Suspense>

        {/* VISIT-01: the stop to act on, with Check in, right under To do. The whole check-in flow starts here. */}
        {top ? (
          <TopCard stop={top} today={day.today} underWay={underWay} crisisLine={branding!.crisisLineNumber} words={words} />
        ) : (
          <Card>
            <CardBody>
              <EmptyState size="sm" title={w.noVisits} description={w.noVisitsText} />
            </CardBody>
          </Card>
        )}

        <StatStrip label={w.numbers}>
          <HomeNumber href="/schedule" title={w.visitsToday} value={day.visits.length} desc={day.sessions.length ? w.andSessions(day.sessions.length) : undefined} />
          <HomeNumber href="/service-logs?view=todo&month=all" title={w.toSubmit} value={owed.length} />
          <HomeNumber href="/time" title={w.thisWeek} value={w.hours(hours(day.week.minutes))} desc={day.week.booked > 0 ? w.ofHours(hours(day.week.booked)) : undefined} />
          {day.week.miles > 0 && <HomeNumber href="/time/mileage" title={w.milesWeek} value={f.number(day.week.miles, 0)} />}
        </StatStrip>

        {/* D-132: the panels in the order the day runs. A panel with nothing in it does not show. */}
        <HomePanels>
          {stops.length > 0 && <DayLine stops={stops} next={top?.state === "later" ? top.id : undefined} words={words} />}
          <Suspense fallback={loading}>
            <DueSoonPanel tasks={data.tasks} training={data.training} today={day.today} words={words} />
          </Suspense>
          {day.onCall && <OnCallPanel shift={day.onCall} today={day.today} words={words} />}
          <Suspense fallback={loading}>
            <NextDaysPanel ahead={data.ahead} from={from} to={to} words={words} />
          </Suspense>
          <Suspense fallback={loading}>
            <NewsPanel news={data.news} agency={branding!.displayName} words={words} />
          </Suspense>
        </HomePanels>
      </main>
    </>
  );
}
