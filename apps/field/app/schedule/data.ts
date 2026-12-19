import type { CompanyCalendar, CompanyEvent, FacilitySession, MySchedule, MyTimeOff, ScheduleView, TimeOff, VisitSummary } from "@tendline/contracts";
import { read } from "@/lib/read";
import { addDays, mondayOf, monthEnd, monthStart, monthStep } from "@/lib/days";

/** SCHED-05: the address of a view at a day (`on`); the plain address is this week. */
export function scheduleHref(view: ScheduleView, on: string, today: string): string {
  const p = new URLSearchParams();
  if (view !== "week") p.set("view", view);
  if (on !== today) p.set("on", on);
  return p.size ? `/schedule?${p}` : "/schedule";
}

/** The first and last day a view shows, and the day its arrows go to. */
export function span(view: ScheduleView, on: string): { from: string; to: string; earlier: string; later: string } {
  if (view === "week") {
    const from = mondayOf(on);
    return { from, to: addDays(from, 6), earlier: addDays(from, -7), later: addDays(from, 7) };
  }
  return { from: monthStart(on), to: monthEnd(on), earlier: monthStep(on, -1), later: monthStep(on, 1) };
}

export type Booked = { kind: "visit"; visit: VisitSummary } | { kind: "session"; session: FacilitySession };
const startOf = (b: Booked) => (b.kind === "visit" ? b.visit.scheduledStart : b.session.scheduledStart);

export interface Days {
  booked: Map<string, Booked[]>;
  holidays: Map<string, string>;
  events: CompanyEvent[];
  off: TimeOff[];
}

/** The person's own work in these days, with the company's events and holidays, and their own time off not declined or taken back. */
export async function getDays(from: string, to: string): Promise<Days> {
  const months = [...new Set([from.slice(0, 7), to.slice(0, 7)])];
  const [mine, off, ...calendars] = await Promise.all([
    read<MySchedule>(`/me/schedule?from=${from}&to=${to}`),
    read<MyTimeOff>("/me/time-off"),
    ...months.map((m) => read<CompanyCalendar>(`/calendar?month=${m}`)),
  ]);
  const all: Booked[] = [...mine.visits.map((visit): Booked => ({ kind: "visit", visit })), ...mine.sessions.map((session): Booked => ({ kind: "session", session }))].sort((a, b) =>
    startOf(a).time.localeCompare(startOf(b).time),
  );
  const booked = new Map<string, Booked[]>();
  for (const b of all) booked.set(startOf(b).day, [...(booked.get(startOf(b).day) ?? []), b]);
  const within = (day: string) => day >= from && day <= to;
  return {
    booked,
    holidays: new Map(calendars.flatMap((c) => c.holidays).filter((h) => within(h.day)).map((h) => [h.day, h.name])),
    events: calendars.flatMap((c) => c.events).filter((e) => within(e.day)),
    off: off.items.filter((o) => (o.status === "approved" || o.status === "requested") && o.lastDay >= from && o.firstDay <= to).sort((a, b) => a.firstDay.localeCompare(b.firstDay)),
  };
}
