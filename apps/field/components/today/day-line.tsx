import Link from "next/link";
import { Badge, Timeline, TimelineEnd, TimelineItem, TimelineMiddle, TimelineStart } from "@wizeworks/silicaui-react";
import { CalendarDays, Car, ChevronRight, Circle, CircleCheck, CircleX, MapPin, Target } from "@tendline/ui/icons";
import { HomePanel } from "@/components/home-parts";
import { StateLabel } from "@/components/state-label";
import type { Stop, StopState } from "@/lib/today";
import { visitPath } from "@/lib/visits";
import { stopLine, stopName, type Words } from "./top-card";

/** Time, rail, words: the same three columns on every row, so the rail is one line. */
const ROW = "gap-x-3! px-3 grid-cols-[5.25rem_1.25rem_minmax(0,1fr)]!";
/** The marker sits by the name, not in the middle of a tall row. */
const MARK = "gap-1 before:h-2.5 before:flex-none!";

const MARKER: Record<StopState, React.ReactNode> = {
  done: <CircleCheck aria-hidden className="size-5! text-success" />,
  now: <Target aria-hidden className="size-5! text-primary" />,
  later: <Circle aria-hidden className="size-4! text-secondary" />,
  missed: <CircleX aria-hidden className="size-5! text-secondary" />,
};

/**
 * VISIT-01, VISIT-10 (D-92): the whole day as one time line, visits and
 * facility sessions together, with the drive before each stop. `next` is the
 * stop the top card shows, when it is not under way. D-132: a panel of Today
 * that keeps every stop, not three: the day is what Today is for.
 */
export function DayLine({ stops, next, words }: { stops: Stop[]; next: string | undefined; words: Words }) {
  const { t, f } = words;
  return (
    <HomePanel title={t.home.yourDay} icon={<CalendarDays />} count={stops.length} all={{ href: "/visits/week", label: t.home.seeSchedule }}>
      <div className="@container border-t border-base-200 px-2 py-2">
        <Timeline className="w-auto!">
          {stops.flatMap((s) => [
            s.drive && (
              <TimelineItem key={`${s.id}-drive`} className={ROW}>
                <TimelineStart />
                <TimelineMiddle className="gap-1 text-secondary">
                  <Car aria-hidden className="size-4!" />
                </TimelineMiddle>
                <TimelineEnd className="text-sm text-secondary">
                  {s.state === "later" && !s.place?.late ? <strong className="font-semibold text-base-content">{t.home.leaveBy(f.clock(s.drive.leaveBy))}</strong> : null}
                  {s.state === "later" && !s.place?.late ? `, ${f.duration(s.drive.minutes)}` : t.home.driveTime(f.duration(s.drive.minutes))}
                  <span className="hidden @md:inline">{`, ${f.miles(s.drive.miles)}`}</span>
                </TimelineEnd>
              </TimelineItem>
            ),
            <StopRow key={s.id} stop={s} next={s.id === next} words={words} />,
          ])}
        </Timeline>
      </div>
    </HomePanel>
  );
}

function StopRow({ stop: s, next, words }: { stop: Stop; next: boolean; words: Words }) {
  const { t, f } = words;
  const now = s.state === "now";
  const left = s.kind === "visit" && s.units && s.units.left > 0 ? t.home.left(f.units(s.units.left, s.units.unit)) : null;
  const line = stopLine(s, words);
  return (
    <TimelineItem aria-current={now ? "step" : undefined} className={`row-link-host rounded-field ${ROW} ${now ? "bg-primary/10" : ""}`}>
      <TimelineStart className="flex flex-col self-start! justify-self-start! text-start! text-sm! whitespace-nowrap tabular-nums">
        <span className="font-semibold leading-6">{f.clock(s.start.time)}</span>
        <span className="text-xs text-secondary">{t.home.until(f.clock(s.end.time))}</span>
      </TimelineStart>
      <TimelineMiddle className={MARK}>{MARKER[s.state]}</TimelineMiddle>
      <TimelineEnd className="flex w-full items-start gap-3 self-start!">
        <span className="flex min-w-0 flex-1 flex-col gap-1 @md:flex-row @md:items-start @md:justify-between @md:gap-3">
          <span className="flex min-w-0 flex-col">
            <Link href={s.kind === "visit" ? visitPath(s.visit) : `/sessions/${s.id}`} className="row-link font-semibold text-base-content no-underline">
              {stopName(s)}
            </Link>
            <span className="text-sm text-secondary">{left ? `${line}. ${left}.` : line}</span>
          </span>
          <Marks stop={s} next={next} words={words} />
        </span>
        <ChevronRight aria-hidden className="mt-1 size-4 shrink-0 text-secondary" />
      </TimelineEnd>
    </TimelineItem>
  );
}

/** What a row must say beyond its marker: late, no units, a new address, the note owed. Silent on a plain later visit. */
function Marks({ stop: s, next, words: { t, terms } }: { stop: Stop; next: boolean; words: Words }) {
  const w = t.home;
  const v = s.kind === "visit" ? s.visit : null;
  return (
    <span className="flex shrink-0 flex-wrap gap-1.5 empty:hidden">
      {s.state === "now" && <StateLabel text={w.checkedIn} tone="ok" />}
      {v?.status === "missed" && <StateLabel text={terms.visitStatus.missed} tone="warning" />}
      {v?.status === "sent_back" && <StateLabel text={w.sentBack} tone="error" />}
      {v?.status === "in_progress" && v.checkOut && <StateLabel text={t.state.waitingForYou} tone="warning" />}
      {s.place?.late && <StateLabel text={w.lateShort} tone="warning" />}
      {s.kind === "visit" && s.units && s.units.left <= 0 && <StateLabel text={w.noUnits} tone="error" />}
      {s.kind === "visit" && s.moved && (
        <Badge color="warning" variant="soft">
          <MapPin aria-hidden />
          {w.newAddress}
        </Badge>
      )}
      {/* A phone shows the same visit in the card just above, so it says this only where there is room. */}
      {next && !s.place?.late && (
        <span className="hidden @md:contents">
          <Badge color="primary" variant="soft">{w.next}</Badge>
        </span>
      )}
    </span>
  );
}
