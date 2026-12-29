import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { boardRange, type MyDay, type MySession } from "@tendline/contracts";
import { ShieldAlert } from "@tendline/ui/icons";
import { BoardCardLoading, BoardPanels, BoardRangeSwitch } from "@tendline/ui/today-board";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { OutboxNotice } from "@/components/outbox-sync";
import { getBoard, TodayNumbers } from "@/components/today/board";
import { NextCard, type UnderWay } from "@/components/today/next-card";
import { NoticesButton } from "@/components/today/notices-button";
import { DueSoonPanel, NewsPanel, NextDaysPanel, OnCallPanel, TodayTodo } from "@/components/today/panels";
import { getBranding } from "@/lib/api";
import { addDays } from "@/lib/days";
import { reportHref } from "@/lib/incidents";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { dayEnd, dayStops, topStop, type Stop } from "@/lib/today";
import { myVisit } from "@/lib/visit";
import { getMyContent } from "./library/data";
import { getNotifications } from "./notifications/data";
import { AddVisitLink } from "@/components/visits/add-visit-link";
import { getDays } from "@/components/visits/calendar-data";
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

/** A panel's own data, started before the page waits on the rest. Marked handled here; the panel that awaits it still gets the error. */
function started<T>(p: Promise<T>): Promise<T> {
  p.catch(() => undefined);
  return p;
}

/**
 * VISIT-01 (D-92), D-173: the consultant's day and their numbers. The title
 * with the date and what the day holds; the large chart; the stop to act on,
 * with Check in and the whole day on a line; To do (service logs to fix or
 * submit, tasks overdue or due today); the month; a card for each part of their
 * work. On a phone the stop and To do come first. The panels under them hold
 * what no card shows: due soon, the shift under way, the next days and the
 * agency's news. A panel whose data is its own loads on its own Suspense.
 */
export default async function TodayPage({ searchParams }: { searchParams: Promise<{ todo?: string; range?: string }> }) {
  const asked = await searchParams;
  const range = boardRange(asked.range);
  const numbers = started(getBoard(range));
  const day = await read<MyDay>("/me/day");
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
  const [branding, notices, underWay, words, board] = await Promise.all([getBranding(), getNotifications(), underWayAt(top), getWords(), numbers]);
  const { t, f } = words;
  const w = t.home;

  const summary = w.summary(day.visits.length, day.sessions.length);
  const lede = !stops.length ? w.noWork : stops.some((s) => s.state === "now" || s.state === "later") ? w.finishAt(summary, f.clock(dayEnd(stops)!.time)) : w.allDone(summary);
  const loading = <BoardCardLoading label={w.loading} />;

  return (
    <>
      <AppBar
        title={w.title}
        tools={<NoticesButton unread={notices.unread} label={w.notices(notices.unread)} />}
        sync
      />
      <main className={`${PAGE} @container flex flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede
          actions={
            <>
              <BoardRangeSwitch range={range} words={t.board} path="/" link={Link} />
              {/* A phone and a tablet report from the More menu. */}
              <Button render={<Link href={reportHref()} scroll={false} />} className="max-lg:hidden">
                <ShieldAlert aria-hidden />
                {w.reportIncident}
              </Button>
              <AddVisitLink />
            </>
          }
        >
          {w.dated(f.label(f.longDay(day.today)), lede)}
        </PageLede>
        <OutboxNotice />

        <TodayNumbers
          board={board}
          shift={day.onCall}
          words={words}
          // VISIT-01: the whole check-in flow starts here.
          next={<NextCard stop={top} stops={stops} today={day.today} now={board.now} underWay={underWay} words={words} />}
          todo={
            <Suspense fallback={<BoardCardLoading label={t.homeParts.todo} />}>
              <TodayTodo day={day} tasks={data.tasks} expanded={asked.todo === "all"} words={words} />
            </Suspense>
          }
        />

        {/* D-132: the panels in the order the day runs. A panel with nothing in it does not show. */}
        <BoardPanels close>
          <Suspense fallback={loading}>
            <DueSoonPanel tasks={data.tasks} training={data.training} today={day.today} words={words} />
          </Suspense>
          {day.onCall?.now && <OnCallPanel shift={day.onCall} today={day.today} words={words} />}
          <Suspense fallback={loading}>
            <NextDaysPanel ahead={data.ahead} from={from} to={to} words={words} />
          </Suspense>
          <Suspense fallback={loading}>
            <NewsPanel news={data.news} agency={branding!.displayName} words={words} />
          </Suspense>
        </BoardPanels>
      </main>
    </>
  );
}
