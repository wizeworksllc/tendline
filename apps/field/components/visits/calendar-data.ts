import type { CompanyCalendar, CompanyEvent, FacilitySession, MySchedule, MyTimeOff, MyVisitView, TimeOff, VisitSummary } from "@tendline/contracts";
import { visitStage } from "@tendline/domain";
import { read } from "@/lib/read";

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

/** The status filter's choice a visit is under, the same as the list's (GET /me/visits). now: YYYY-MM-DDTHH:MM on the reader's clock. */
export function viewOf(v: VisitSummary, now: string): Exclude<MyVisitView, "all"> {
  const stage = visitStage(v);
  if (stage === "booked" || stage === "late") return `${v.scheduledEnd.day}T${v.scheduledEnd.time}` <= now ? "todo" : "booked";
  if (stage === "log" || stage === "sent_back") return "todo";
  return stage === "billed" ? "approved" : stage;
}
