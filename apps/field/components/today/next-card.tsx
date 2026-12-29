import Link from "next/link";
import { Badge, Button } from "@wizeworks/silicaui-react";
import type { BehaviorTally, LocalTime, VisitGoal } from "@tendline/contracts";
import { facilityMapHref } from "@tendline/adapter-map";
import { Circle, CircleCheck, MapPin, Navigation, NotebookPen, QrCode, ShieldAlert, UserRound } from "@tendline/ui/icons";
import { BoardBar, BoardBarRow, BoardCard, BoardEmpty, BoardFigure, BoardRows } from "@tendline/ui/today-board";
import { StateLabel } from "@/components/state-label";
import { addDays } from "@/lib/days";
import { clientName } from "@/lib/format";
import type { getWords } from "@/lib/lang";
import { bookedMinutes, dayStrip, type Stop } from "@/lib/today";
import { visitPath } from "@/lib/visits";
import { MinutesLeft, SoFar, SoFarBar } from "./so-far";

export type Words = Awaited<ReturnType<typeof getWords>>;

/** What is done at a stop and where: "Behavior consulting at home", "Training: De-escalation basics". */
export function stopLine(s: Stop, { t, terms }: Words): string {
  if (s.kind === "session") return [terms.service[s.session.service], s.session.topic].filter(Boolean).join(": ");
  const what = s.visit.service.name;
  if (s.place?.facility) return t.home.atPlace(what, s.place.facility);
  return s.visit.location === "home" ? t.home.atHome(what) : s.visit.location === "community" ? t.home.inCommunity(what) : what;
}

export const stopName = (s: Stop) => (s.kind === "visit" ? clientName(s.visit.client) : s.session.facility.name);
const stopHref = (s: Stop) => (s.kind === "visit" ? visitPath(s.visit) : `/sessions/${s.id}`);
/** Two letters for a block of the day: the same as on a photo. */
const letters = (s: Stop) => (s.kind === "visit" ? `${s.visit.client.firstName[0]}${s.visit.client.lastName[0]}` : s.session.facility.name.split(" ").slice(0, 2).map((x) => x[0]).join(""));

/** What the visit under way has recorded so far, and since when the person is there. */
export interface UnderWay {
  minutes: number;
  goals: VisitGoal[];
  behaviors: BehaviorTally[];
}

/** Stops listed under the day, and goals and behaviors while checked in; the visit screen has them all. */
const ROWS = 3;

/**
 * VISIT-01 (D-92, D-173): the stop to act on, as one of Today's cards. Before
 * it, the minutes until the person leaves, the day on a line, the next visits
 * with their units left, and "Check in". During it, the time so far, what is
 * recorded and "Open visit". With nothing left today, the next visit on a
 * later day.
 */
export function NextCard({ stop: s, stops, today, now, underWay, words }: { stop: Stop | undefined; stops: Stop[]; today: string; now: LocalTime; underWay: UnderWay | null; words: Words }) {
  const { t, f } = words;
  const w = t.home;
  const m = t.board.mine;
  const note = f.clock(now.time);
  if (!s) {
    return (
      <BoardCard title={m.next} note={note} all={{ href: "/visits/week", label: m.openWeek }} link={Link}>
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold">{w.noVisits}</span>
          <BoardEmpty>{w.noVisitsText}</BoardEmpty>
        </div>
        {stops.length > 0 && <DayStrip stops={stops} next={undefined} now={now} words={words} />}
      </BoardCard>
    );
  }
  const here = s.state === "now";
  const ahead = s.start.day !== today;
  const units = s.kind === "visit" ? s.units : undefined;
  const address = s.place?.address;
  const recorded = underWay ? [...underWay.goals.map((g) => goalRow(g, words)), ...underWay.behaviors.map((b) => behaviorRow(b, words))] : [];
  const coming = ahead ? [s] : [s, ...stops.filter((x) => x.id !== s.id && x.state === "later")];

  return (
    <BoardCard title={here ? m.under : m.next} note={note} link={Link}>
      {here && underWay ? (
        <div className="flex flex-col gap-2.5">
          <SoFar minutes={underWay.minutes} booked={bookedMinutes(s)} name={stopName(s)} />
          <SoFarBar minutes={underWay.minutes} booked={bookedMinutes(s)} />
        </div>
      ) : (
        <Until stop={s} today={today} now={now} words={words} />
      )}

      {!ahead && <DayStrip stops={stops} next={s.id} now={now} words={words} />}

      {(s.kind === "visit" && s.moved) || (units && units.left <= 0) ? (
        <div className="flex flex-col gap-1.5 text-sm">
          {s.kind === "visit" && s.moved && (
            <span className="flex flex-wrap items-center gap-2">
              <Badge color="warning" variant="soft"><MapPin aria-hidden />{w.newAddress}</Badge>
              {address && [address.line, address.city].filter(Boolean).join(", ")}
            </span>
          )}
          {units && units.left <= 0 && (
            <span className="flex flex-wrap items-center gap-2">
              <StateLabel text={w.noUnits} tone="error" />
              {w.noUnitsText}
            </span>
          )}
        </div>
      ) : null}

      {here && recorded.length > 0 ? (
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-semibold">{w.toRecord}</span>
          <ul className="flex flex-col gap-2">
            {recorded.slice(0, ROWS).map((r) => (
              <li key={r.id} className="flex items-start gap-2.5">
                {r.text ? <CircleCheck aria-hidden className="mt-0.5 size-4.5 shrink-0 text-success" /> : <Circle aria-hidden className="mt-0.5 size-4.5 shrink-0 text-secondary" />}
                <span className="min-w-0 flex-1">{r.name}</span>
                <span className="shrink-0 text-secondary tabular-nums">{r.text ?? w.notRecorded}</span>
              </li>
            ))}
            {recorded.length > ROWS && <li className="ps-7 text-secondary">{w.moreToRecord(recorded.length - ROWS)}</li>}
          </ul>
        </div>
      ) : (
        <BoardRows>
          {coming.slice(0, ROWS).map((x) => (
            <ComingRow key={x.id} stop={x} words={words} />
          ))}
        </BoardRows>
      )}

      {/* The card's buttons sit level with its foot, two to a row; a third takes its own. */}
      <div className="mt-auto flex flex-wrap gap-2 *:flex-[1_1_calc(50%-0.25rem)] *:whitespace-nowrap max-sm:*:min-h-11">
        {here ? (
          <Button render={<Link href={s.kind === "visit" ? `/visits/${s.id}` : `/sessions/${s.id}`} />} color="primary">
            <NotebookPen aria-hidden />
            {s.kind === "visit" ? w.openVisit : w.openSession}
          </Button>
        ) : (
          !ahead && (
            <Button render={<Link href={s.kind === "visit" ? `/visits/${s.id}/check-in` : `/sessions/${s.id}`} />} color="primary">
              {s.place?.facility ? <MapPin aria-hidden /> : <QrCode aria-hidden />}
              {w.checkIn}
            </Button>
          )
        )}
        {!ahead && s.place?.planId && (
          <Button render={<Link href={`/plans/${s.place.planId}?from=/`} />}>
            <ShieldAlert aria-hidden />
            {w.crisisPlan}
          </Button>
        )}
        {/* The way to a home is the map on the person's own page, drawn in the app. */}
        {!here && s.kind === "visit" && (ahead || (!s.place?.facility && !s.place?.planId)) && (
          <Button render={<Link href={`/individuals/${s.visit.client.id}`} />}>
            <UserRound aria-hidden />
            {w.openRecord}
          </Button>
        )}
        {/* A facility is a business, so its address may go to a map app. A client's home never does. */}
        {!here && s.place?.facility && address && (
          <a href={facilityMapHref([address.line, address.city].filter(Boolean).join(", "))} target="_blank" rel="noopener noreferrer" className="btn">
            <Navigation aria-hidden />
            {w.directions}
          </a>
        )}
      </div>
    </BoardCard>
  );
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
/** Past this many minutes the clock time says more than a count. */
const COUNT_FROM = 120;

/** The large number: the minutes until the person leaves, or when the visit is. */
function Until({ stop: s, today, now, words: { t, f } }: { stop: Stop; today: string; now: LocalTime; words: Words }) {
  const w = t.home;
  if (s.start.day !== today) {
    const tomorrow = s.start.day === addDays(today, 1);
    return <BoardFigure size="md" value={f.clock(s.start.time)}>{f.label(tomorrow ? f.dayTime(s.start, today).replace(`, ${f.clock(s.start.time)}`, "") : f.longDay(s.start.day))}</BoardFigure>;
  }
  const drive = s.drive && w.drive(f.duration(s.drive.minutes), f.miles(s.drive.miles));
  if (s.place?.late) return <BoardFigure size="md" value={<span className="text-warning">{w.lateShort}</span>}>{f.clockRange(s.start.time, s.end.time)}{drive && <><br />{drive}</>}</BoardFigure>;
  const minutes = minutesOf(s.drive?.leaveBy ?? s.start.time) - minutesOf(now.time);
  if (minutes > COUNT_FROM) return <BoardFigure size="md" value={s.drive ? w.leaveBy(f.clock(s.drive.leaveBy)) : w.startsAt(f.clock(s.start.time))}>{drive}</BoardFigure>;
  return <MinutesLeft minutes={minutes} drive={drive} />;
}

function ComingRow({ stop: s, words: { t, f } }: { stop: Stop; words: Words }) {
  const m = t.board.mine;
  const u = s.kind === "visit" ? s.units : undefined;
  const left = u ? m.left(f.units(Math.max(0, u.left), u.unit)) : "";
  return (
    <BoardBarRow
      href={stopHref(s)}
      name={<><span className="font-semibold">{stopName(s)}</span> {m.at(f.clock(s.start.time))}</>}
      amount={left}
      bar={u ? <BoardBar thin value={Math.max(0, u.left)} max={u.authorized} short={u.left <= 0} label={left} /> : null}
      link={Link}
    />
  );
}

/** The day on one line: a block for each stop as long as it lasts, the drives between them, and the time now. */
function DayStrip({ stops, next, now, words }: { stops: Stop[]; next: string | undefined; now: LocalTime; words: Words }) {
  const { t, f } = words;
  const strip = dayStrip(stops, now);
  const m = t.board.mine;
  const said = stops.map((s) => `${stopName(s)}, ${f.clockRange(s.start.time, s.end.time)}, ${stopLine(s, words)}`).join("; ");
  return (
    <div role="img" aria-label={m.dayStrip(said)} className="flex flex-col gap-1 text-sm text-secondary">
      <span className="relative block h-14">
        <span className="absolute inset-x-0 top-1/2 border-t border-base-300" />
        {strip.blocks.map((b) => (
          <span key={b.stop.id}>
            {b.drive && <span className="absolute top-1/2 h-1.5 min-w-1.5 -translate-y-1/2 rounded-full bg-secondary" style={{ insetInlineStart: `${b.drive.at}%`, width: `${b.drive.width}%` }} />}
            <span
              className={`absolute inset-y-2 flex items-center justify-center overflow-hidden rounded-md text-sm font-semibold ${b.stop.id === next ? "bg-primary text-primary-content" : b.stop.state === "later" ? "bg-primary/25 text-base-content" : "bg-base-300 text-base-content"}`}
              style={{ insetInlineStart: `${b.at}%`, width: `${b.width}%` }}
            >
              {letters(b.stop)}
            </span>
          </span>
        ))}
        {strip.now !== null && <span className="absolute inset-y-0 border-s-2 border-base-content" style={{ insetInlineStart: `${strip.now}%` }} />}
      </span>
      <span className="relative flex justify-between">
        <span className={strip.now !== null && strip.now < 33 ? "invisible" : ""}>{f.clock(strip.from)}</span>
        {strip.now !== null && (
          <span className="absolute -translate-x-1/2 font-semibold text-base-content" style={{ insetInlineStart: `${Math.min(94, Math.max(6, strip.now))}%` }}>
            {m.nowMark}
          </span>
        )}
        <span className={strip.now !== null && strip.now > 67 ? "invisible" : ""}>{f.clock(strip.to)}</span>
      </span>
    </div>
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
