// VISIT-01 (D-92): what the consultant's Today makes of the day the API sends:
// the stops in one line, the one to look at now, the notes owed, what is due
// and the next days. Pure, so the tests check it without a server.
import type { FacilitySession, LocalTime, MyDay, MyDrive, MyStop, MyUnitsLeft, Task, TimeOff, VisitSummary } from "@tendline/contracts";
import { addDays } from "./days";

/** done: behind them, whether or not the note is signed. now: checked in. later: not started. missed: it was due and did not happen. */
export type StopState = "done" | "now" | "later" | "missed";

export type Stop = {
  id: string;
  start: LocalTime;
  end: LocalTime;
  state: StopState;
  place: MyStop | undefined;
  drive: MyDrive | undefined;
} & ({ kind: "visit"; visit: VisitSummary; units: MyUnitsLeft | undefined; moved: boolean } | { kind: "session"; session: FacilitySession });

const stamp = (t: LocalTime) => `${t.day}T${t.time}`;

function visitState(v: VisitSummary): StopState {
  if (v.status === "scheduled") return "later";
  if (v.status === "missed") return "missed";
  return v.status === "in_progress" && !v.checkOut ? "now" : "done";
}

const SESSION_STATE: Record<FacilitySession["status"], StopState> = { scheduled: "later", in_progress: "now", done: "done", cancelled: "missed" };

const visitStop = (day: MyDay, visit: VisitSummary): Stop => ({
  kind: "visit",
  id: visit.id,
  start: visit.scheduledStart,
  end: visit.scheduledEnd,
  state: visitState(visit),
  place: day.stops.find((s) => s.id === visit.id),
  drive: day.drives.find((d) => d.stopId === visit.id),
  visit,
  units: day.unitsLeft.find((u) => u.visitId === visit.id),
  moved: day.newAddress.includes(visit.id),
});

/** Today's visits and facility sessions in one line, in time order. */
export function dayStops(day: MyDay): Stop[] {
  return [
    ...day.visits.map((v) => visitStop(day, v)),
    ...day.sessions.map((session): Stop => ({
      kind: "session",
      id: session.id,
      start: session.scheduledStart,
      end: session.scheduledEnd,
      state: SESSION_STATE[session.status],
      place: day.stops.find((s) => s.id === session.id),
      drive: day.drives.find((d) => d.stopId === session.id),
      session,
    })),
  ].sort((a, b) => stamp(a.start).localeCompare(stamp(b.start)));
}

/** The stop to look at now: the one under way, else the next not started, else the next visit on a later day. */
export function topStop(day: MyDay, stops: Stop[]): Stop | undefined {
  return stops.find((s) => s.state === "now") ?? stops.find((s) => s.state === "later") ?? (day.next ? visitStop(day, day.next) : undefined);
}

/** The next stop of the day not started yet, other than this one. */
export const nextAfter = (stops: Stop[], id: string): Stop | undefined => stops.find((s) => s.id !== id && s.state === "later");

/** When the day's last stop ends. */
export const dayEnd = (stops: Stop[]): LocalTime | undefined => stops.map((s) => s.end).sort((a, b) => stamp(a).localeCompare(stamp(b))).at(-1);

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
/** How long a stop is booked for; one that runs past midnight counts to its end the next day. */
export const bookedMinutes = (s: Pick<Stop, "start" | "end">) => minutesOf(s.end.time) - minutesOf(s.start.time) + (s.end.day > s.start.day ? 24 * 60 : 0);

/** Visits the person still has to submit: sent back first (a fix the office waits for), then the oldest (D-128). */
export function visitsToSubmit(day: MyDay): VisitSummary[] {
  return [...day.toSubmit, ...day.visits.filter((v) => v.status === "sent_back" || (v.status === "in_progress" && v.checkOut))].sort(
    (a, b) => Number(b.status === "sent_back") - Number(a.status === "sent_back") || stamp(a.scheduledStart).localeCompare(stamp(b.scheduledStart)),
  );
}

/** "Soon" on Today: overdue, or due in the next seven days. */
const SOON_DAYS = 7;

/** TASK-04: the tasks overdue or due soon, soonest first. */
export const dueSoon = (tasks: Task[], today: string): Task[] =>
  tasks.filter((t) => t.state !== "done" && t.dueOn <= addDays(today, SOON_DAYS)).sort((a, b) => a.dueOn.localeCompare(b.dueOn));

export interface NextDay {
  day: string;
  visits: number;
  sessions: number;
  /** The first start and the last end, "09:00"; null on a day with no work. */
  from: string | null;
  to: string | null;
  holiday: string | null;
  off: boolean;
}

type Booked = { kind: "visit"; visit: VisitSummary } | { kind: "session"; session: FacilitySession };

/** SCHED-05: the next days that hold work, a holiday or an approved day off, at most `most`. `days` are in order. */
export function nextDays(days: string[], found: { booked: Map<string, Booked[]>; holidays: Map<string, string>; off: TimeOff[] }, most: number): NextDay[] {
  return days
    .map((day): NextDay => {
      const work = found.booked.get(day) ?? [];
      const times = work.map((b) => (b.kind === "visit" ? b.visit : b.session));
      return {
        day,
        visits: work.filter((b) => b.kind === "visit").length,
        sessions: work.filter((b) => b.kind === "session").length,
        from: times.map((x) => x.scheduledStart.time).sort()[0] ?? null,
        // Work that runs past midnight fills the day to its end.
        to: times.map((x) => (x.scheduledEnd.day > day ? "23:59" : x.scheduledEnd.time)).sort().at(-1) ?? null,
        holiday: found.holidays.get(day) ?? null,
        off: found.off.some((o) => o.status === "approved" && !o.part && o.firstDay <= day && o.lastDay >= day),
      };
    })
    .filter((d) => d.from !== null || d.holiday !== null || d.off)
    .slice(0, most);
}

/** D-132: one job in Today's To do: a service log to fix or submit, or a task overdue or due today. */
export type TodayJob =
  | { kind: "sent_back" | "to_submit"; visit: VisitSummary; reviewer: MyDay["sentBack"][number] | undefined }
  | { kind: "overdue" | "due_today"; task: Task };

const JOB_ORDER: Record<TodayJob["kind"], number> = { sent_back: 0, overdue: 1, to_submit: 2, due_today: 3 };

/**
 * D-132, VISIT-09, APPR-03, TASK-04: Today's To do, the work with a deadline
 * now. A log sent back first (the office waits on it), then tasks overdue,
 * then logs to submit, then tasks due today. Tasks due later are Due soon.
 */
export function todayJobs(day: MyDay, tasks: Task[]): TodayJob[] {
  const logs = visitsToSubmit(day).map(
    (visit): TodayJob => ({ kind: visit.status === "sent_back" ? "sent_back" : "to_submit", visit, reviewer: day.sentBack.find((x) => x.visitId === visit.id) }),
  );
  const due = dueSoon(tasks, day.today)
    .filter((t) => t.dueOn <= day.today)
    .map((task): TodayJob => ({ kind: task.dueOn < day.today ? "overdue" : "due_today", task }));
  // A stable sort keeps each kind in the order its list gave it.
  return [...logs, ...due].sort((a, b) => JOB_ORDER[a.kind] - JOB_ORDER[b.kind]);
}

/** D-132, TASK-04: Due soon on Today: the tasks due after today and within a week. Overdue and today's are in To do. */
export const dueLater = (tasks: Task[], today: string): Task[] => dueSoon(tasks, today).filter((t) => t.dueOn > today);

export interface DayStrip {
  /** The first and the last hour the line shows, "08:00". */
  from: string;
  to: string;
  /** Each stop's place on the line in percent, with the drive before it. */
  blocks: { stop: Stop; at: number; width: number; drive: { at: number; width: number } | null }[];
  /** The time now in percent; null outside the line. */
  now: number | null;
}

const clockAt = (minutes: number) => `${String(Math.min(23, Math.floor(minutes / 60))).padStart(2, "0")}:${minutes >= 24 * 60 ? "59" : "00"}`;

/** VISIT-01 (D-173): the day on one line, from the hour before the first drive to the hour after the last stop. */
export function dayStrip(stops: Stop[], now: LocalTime): DayStrip {
  const times = stops.map((s) => {
    const start = minutesOf(s.start.time);
    return { stop: s, start, end: start + bookedMinutes(s), drive: s.drive?.minutes ?? 0 };
  });
  const at = minutesOf(now.time);
  const from = Math.floor(Math.min(at, ...times.map((x) => x.start - x.drive)) / 60) * 60;
  const to = Math.min(24 * 60, Math.ceil(Math.max(at, ...times.map((x) => x.end)) / 60) * 60);
  const pct = (m: number) => ((Math.min(to, m) - from) / (to - from || 1)) * 100;
  return {
    from: clockAt(from),
    to: clockAt(to),
    blocks: times.map((x, i) => {
      // The drive ends where the stop starts, and never runs under the stop before it.
      const leaves = Math.max(x.start - x.drive, i ? times[i - 1]!.end : from);
      return { stop: x.stop, at: pct(x.start), width: pct(x.end) - pct(x.start), drive: x.drive && leaves < x.start ? { at: pct(leaves), width: pct(x.start) - pct(leaves) } : null };
    }),
    now: at >= from && at <= to ? pct(at) : null,
  };
}
