import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { BehaviorTally, VisitGoal } from "@tendline/contracts";
import { Circle, CircleCheck, Clock, Hourglass, MapPin, Navigation, NotebookPen, PhoneCall, QrCode, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import { addDays } from "@/lib/days";
import { clientName } from "@/lib/format";
import { facilityMapHref } from "@tendline/adapter-map";
import type { getWords } from "@/lib/lang";
import { bookedMinutes, type Stop } from "@/lib/today";
import { SoFar, SoFarBar } from "./so-far";

export type Words = Awaited<ReturnType<typeof getWords>>;

/** What is done at a stop and where: "Behavior consulting at home", "Training: De-escalation basics". */
export function stopLine(s: Stop, { t, terms }: Words): string {
  if (s.kind === "session") return [terms.service[s.session.service], s.session.topic].filter(Boolean).join(": ");
  const what = s.visit.service.name;
  if (s.place?.facility) return t.home.atPlace(what, s.place.facility);
  return s.visit.location === "home" ? t.home.atHome(what) : s.visit.location === "community" ? t.home.inCommunity(what) : what;
}

export const stopName = (s: Stop) => (s.kind === "visit" ? clientName(s.visit.client) : s.session.facility.name);

/** What the visit under way has recorded so far, and since when the person is there. */
export interface UnderWay {
  minutes: number;
  goals: VisitGoal[];
  behaviors: BehaviorTally[];
}

/** At most this many goals and behaviors on Today; the visit screen has them all. */
const RECORD_SHOWN = 5;

/**
 * VISIT-01 (D-92): the stop to act on. Before it, when to leave and "Check in";
 * during it, the time so far, what is recorded and "Open visit"; with nothing
 * left today, the next visit on a later day. The card reacts to its own width.
 */
export function TopCard({ stop: s, today, underWay, crisisLine, words }: { stop: Stop; today: string; underWay: UnderWay | null; crisisLine: string | null; words: Words }) {
  const { t, f } = words;
  const w = t.home;
  const now = s.state === "now";
  const ahead = s.start.day !== today;
  const late = s.place?.late ?? false;
  const units = s.kind === "visit" ? s.units : undefined;
  const address = s.place?.address;
  const line = stopLine(s, words);
  const href = s.kind === "visit" ? `/visits/${s.id}` : `/sessions/${s.id}`;
  const recorded = underWay ? [...underWay.goals.map((g) => goalRow(g, words)), ...underWay.behaviors.map((b) => behaviorRow(b, words))] : [];

  return (
    <Card className="@container border-primary">
      <CardBody className="gap-4">
        <div className="flex flex-col gap-3 @xl:flex-row @xl:items-start @xl:justify-between @xl:gap-page">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Heading level={2} size={3}>{stopName(s)}</Heading>
              {now && <StateLabel text={w.checkedIn} tone="ok" />}
              {s.kind === "visit" && s.moved && <Badge color="warning" variant="soft"><MapPin aria-hidden />{w.newAddress}</Badge>}
            </span>
            <span className="text-secondary">{ahead ? w.nextVisit(line) : line}</span>
          </div>
          {now && underWay ? (
            <SoFar minutes={underWay.minutes} booked={bookedMinutes(s)} />
          ) : ahead ? (
            <Big {...nextTime(s, today, words)} />
          ) : late ? (
            <Big text={w.late(f.clock(s.start.time))} under={s.drive && w.drive(f.duration(s.drive.minutes), f.miles(s.drive.miles))} />
          ) : s.drive ? (
            <Big text={w.leaveBy(f.clock(s.drive.leaveBy))} under={w.drive(f.duration(s.drive.minutes), f.miles(s.drive.miles))} />
          ) : (
            <Big text={w.startsAt(f.clock(s.start.time))} />
          )}
        </div>

        {now && underWay && <SoFarBar minutes={underWay.minutes} booked={bookedMinutes(s)} />}

        <div className="flex flex-col gap-2 @xl:flex-row @xl:flex-wrap @xl:gap-x-7">
          <Fact icon={<Clock aria-hidden />}>{now ? w.checkedInAt(f.clock(checkInOf(s)), f.clock(s.end.time)) : f.clockRange(s.start.time, s.end.time)}</Fact>
          {!now && address && <Fact icon={<MapPin aria-hidden />}>{[address.line, address.city].filter(Boolean).join(", ")}</Fact>}
          {units && units.left > 0 && <Fact icon={<Hourglass aria-hidden />}>{w.unitsLeft(f.units(units.left, units.unit))}</Fact>}
        </div>
        {units && units.left <= 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StateLabel text={w.noUnits} tone="error" />
            {w.noUnitsText}
          </div>
        )}

        {recorded.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-base-300 pt-3">
            <Heading level={3} size={6}>{w.toRecord}</Heading>
            <ul className="flex flex-col gap-2 text-sm">
              {recorded.slice(0, RECORD_SHOWN).map((r) => (
                <li key={r.id} className="flex items-start gap-2.5">
                  {r.text ? <CircleCheck aria-hidden className="mt-0.5 size-4.5 shrink-0 text-success" /> : <Circle aria-hidden className="mt-0.5 size-4.5 shrink-0 text-secondary" />}
                  <span className="min-w-0 flex-1">{r.name}</span>
                  <span className="shrink-0 text-secondary tabular-nums">{r.text ?? w.notRecorded}</span>
                </li>
              ))}
              {recorded.length > RECORD_SHOWN && <li className="pl-7 text-secondary">{w.moreToRecord(recorded.length - RECORD_SHOWN)}</li>}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-2 @xl:gap-2.5">
          {now ? (
            <Button render={<Link href={href} />} color="primary" size="lg" className={FIRST}>
              <NotebookPen aria-hidden />
              {s.kind === "visit" ? w.openVisit : w.openSession}
            </Button>
          ) : (
            !ahead && (
              <Button render={<Link href={s.kind === "visit" ? `${href}/check-in` : href} />} color="primary" size="lg" className={FIRST}>
                {s.place?.facility ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
                {w.checkIn}
              </Button>
            )
          )}
          {/* The way to a home is the map on the person's own page, drawn in the app. */}
          {!now && s.kind === "visit" && (ahead || !s.place?.facility) && (
            <Button render={<Link href={`/individuals/${s.visit.client.id}`} />} className={OTHER}>
              <UserRound aria-hidden />
              {w.openRecord}
            </Button>
          )}
          {/* A facility is a business, so its address may go to a map app. A client's home never does. */}
          {!now && s.place?.facility && address && (
            <a href={facilityMapHref([address.line, address.city].filter(Boolean).join(", "))} target="_blank" rel="noopener noreferrer" className={`btn ${OTHER}`}>
              <Navigation aria-hidden />
              {w.directions}
            </a>
          )}
          {!ahead && s.place?.planId && (
            <Button render={<Link href={`/plans/${s.place.planId}?from=/`} />} className={OTHER}>
              <ShieldAlert aria-hidden />
              {w.crisisPlan}
            </Button>
          )}
          {now && crisisLine && (
            <a href={`tel:${crisisLine.replace(/[^\d+]/g, "")}`} className={`btn ${OTHER}`}>
              <PhoneCall aria-hidden />
              {w.crisisLine}
            </a>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

/** A phone gives the main button its own row and the others share the next; a wider card sets them side by side at their own width. */
const FIRST = "w-full @xl:w-auto @xl:px-6";
const OTHER = "flex-1 whitespace-nowrap @xl:flex-none @xl:min-h-12";

/** A visit on a later day: "Monday, 9:00 AM" over "December 21"; "Tomorrow, 9:00 AM" over its whole day. */
function nextTime(s: Stop, today: string, { f }: Words) {
  const day = f.longDay(s.start.day);
  if (s.start.day === addDays(today, 1)) return { text: f.label(f.dayTime(s.start, today)), under: f.label(day) };
  const [weekday, date] = day.split(", ");
  return { text: `${f.label(weekday!)}, ${f.clock(s.start.time)}`, under: date };
}

const checkInOf = (s: Stop) => (s.kind === "visit" ? s.visit.checkIn : s.session.checkIn)?.time ?? s.start.time;

function Big({ text, under }: { text: string; under?: string | undefined }) {
  return (
    <div className="flex shrink-0 flex-col @xl:items-end">
      <span className="text-xl font-semibold tabular-nums">{text}</span>
      {under && <span className="text-sm text-secondary">{under}</span>}
    </div>
  );
}

export function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-start gap-2 text-sm text-secondary [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
      {icon}
      <span>{children}</span>
    </span>
  );
}

/** GOAL-02: a goal and what is taken for it so far; null until something is. */
function goalRow({ goal, data, taken }: VisitGoal, { t, f }: Words) {
  const text = goal.method === "trials" ? t.home.recordedTries(data.correct + data.incorrect) : goal.method === "duration" ? f.duration(data.seconds / 60) : t.home.recordedTimes(data.count);
  return { id: goal.id, name: goal.name, text: taken ? text : null };
}

/** VISIT-13: a target behavior and its count so far. */
function behaviorRow(b: BehaviorTally, { t, f }: Words) {
  return { id: b.behavior, name: b.behavior, text: b.count ? t.home.recordedTimes(b.count) : b.seconds ? f.duration(b.seconds / 60) : null };
}
