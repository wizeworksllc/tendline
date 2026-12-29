// VISIT-01 (D-92): what Today makes of the day the API sends. Synthetic people only.
import { describe, expect, it } from "vitest";
import type { FacilitySession, MyDay, Task, TimeOff, VisitSummary } from "@tendline/contracts";
import { bookedMinutes, dayEnd, dayStops, dayStrip, dueLater, dueSoon, nextDays, todayJobs, visitsToSubmit, topStop } from "@/lib/today";

const TODAY = "2026-12-18";
const at = (time: string, day = TODAY) => ({ day, time });
const visit = (id: string, start: string, end: string, x: Partial<VisitSummary> = {}, day = TODAY) =>
  ({ id, status: "scheduled", client: { id: `c-${id}`, firstName: "Keanu", lastName: "Her" }, scheduledStart: at(start, day), scheduledEnd: at(end, day), checkIn: null, checkOut: null, late: false, ...x }) as VisitSummary;
const session = (id: string, start: string, end: string, status: FacilitySession["status"] = "scheduled", day = TODAY) =>
  ({ id, status, scheduledStart: at(start, day), scheduledEnd: at(end, day), checkIn: null, checkOut: null }) as FacilitySession;
const day = (x: Partial<MyDay>): MyDay => ({
  today: TODAY,
  person: { id: "me", name: "Kayla Whitfield" },
  visits: [],
  drives: [],
  stops: [],
  next: null,
  newAddress: [],
  week: { minutes: 0, booked: 0, miles: 0 },
  toSubmit: [],
  sentBack: [],
  onCall: null,
  sessions: [],
  unitsLeft: [],
  ...x,
});
const out = { checkIn: at("08:30"), checkOut: at("10:00") };

describe("VISIT-01 the day on the consultant's Today (D-92)", () => {
  it("VISIT-01 VISIT-10 puts visits and facility sessions in one line by time, each with where it stands", () => {
    const stops = dayStops(
      day({
        visits: [visit("a", "08:30", "10:00", { status: "in_progress", ...out }), visit("b", "11:00", "13:00", { status: "in_progress", checkIn: at("11:00") }), visit("d", "15:30", "16:30"), visit("e", "17:00", "17:30", { status: "missed" })],
        sessions: [session("c", "13:45", "14:45")],
      }),
    );
    expect(stops.map((s) => [s.id, s.state])).toEqual([["a", "done"], ["b", "now"], ["c", "later"], ["d", "later"], ["e", "missed"]]);
    expect(dayEnd(stops)?.time).toBe("17:30");
    expect(dayEnd([])).toBeUndefined();
  });

  it("VISIT-01 looks at the stop under way first, then the next one, then the next visit on a later day", () => {
    const top = (d: MyDay) => topStop(d, dayStops(d))?.id;
    const done = visit("done", "08:30", "10:00", { status: "submitted", ...out });
    const now = visit("now", "14:00", "15:00", { status: "in_progress", checkIn: at("14:00") });
    expect(top(day({ visits: [done, visit("next", "11:00", "12:00"), now] }))).toBe("now");
    expect(top(day({ visits: [done], sessions: [session("s", "13:00", "14:00")] }))).toBe("s");
    expect(top(day({ visits: [done], next: visit("monday", "09:00", "10:00", {}, "2026-12-21") }))).toBe("monday");
    expect(top(day({ visits: [done] }))).toBeUndefined();
  });

  it("VISIT-01 counts booked minutes past midnight", () => {
    expect(bookedMinutes({ start: at("11:00"), end: at("13:00") })).toBe(120);
    expect(bookedMinutes({ start: at("23:30"), end: at("00:15", "2026-12-19") })).toBe(45);
  });

  it("VISIT-07 APPR-03 lists notes sent back before notes owed, oldest first", () => {
    const owed = visitsToSubmit(
      day({
        visits: [visit("today", "08:30", "10:00", { status: "in_progress", ...out }), visit("open", "11:00", "12:00", { status: "in_progress", checkIn: at("11:00") })],
        toSubmit: [visit("old", "09:00", "10:00", { status: "in_progress", ...out }, "2026-12-14"), visit("back", "09:00", "10:00", { status: "sent_back", ...out }, "2026-12-16")],
      }),
    );
    expect(owed.map((v) => v.id)).toEqual(["back", "old", "today"]);
  });

  it("TASK-04 keeps tasks overdue or due within a week", () => {
    const task = (id: string, dueOn: string, state: Task["state"] = "open") => ({ id, dueOn, state }) as Task;
    expect(dueSoon([task("week", "2026-12-25"), task("far", "2026-12-26"), task("late", "2026-12-16", "overdue"), task("done", "2026-12-18", "done")], TODAY).map((t) => t.id)).toEqual(["late", "week"]);
  });

  it("SCHED-05 shows only the next days that hold work, a holiday or an approved whole day off", () => {
    const off = (firstDay: string, x: Partial<TimeOff> = {}) => ({ firstDay, lastDay: firstDay, status: "approved", part: null, ...x }) as TimeOff;
    const found = {
      booked: new Map([
        ["2026-12-21", [{ kind: "visit" as const, visit: visit("a", "09:00", "10:00", {}, "2026-12-21") }, { kind: "session" as const, session: session("b", "14:00", "16:00", "scheduled", "2026-12-21") }]],
      ]),
      holidays: new Map([["2026-12-24", "Winter break"]]),
      off: [off("2026-12-22"), off("2026-12-23", { status: "requested" })],
    };
    const days = ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"];
    expect(nextDays(days, found, 3)).toEqual([
      { day: "2026-12-21", visits: 1, sessions: 1, from: "09:00", to: "16:00", holiday: null, off: false },
      { day: "2026-12-22", visits: 0, sessions: 0, from: null, to: null, holiday: null, off: true },
      { day: "2026-12-24", visits: 0, sessions: 0, from: null, to: null, holiday: "Winter break", off: false },
    ]);
    expect(nextDays(days, found, 1).map((d) => d.day)).toEqual(["2026-12-21"]);
  });
});

describe("D-132 Today follows the home page standard", () => {
  const task = (id: string, dueOn: string, state: Task["state"] = "open") => ({ id, dueOn, state }) as Task;

  it("VISIT-09 APPR-03 TASK-04 D-132 To do holds logs sent back, tasks overdue, logs to submit, then tasks due today", () => {
    const jobs = todayJobs(
      day({
        visits: [visit("today", "08:30", "10:00", { status: "in_progress", ...out })],
        toSubmit: [visit("back", "09:00", "10:00", { status: "sent_back", ...out }, "2026-12-16")],
        sentBack: [{ visitId: "back", by: "Ofelia Marquez", words: "Add the parent who was there." }],
      }),
      [task("due", TODAY), task("late", "2026-12-15", "overdue"), task("later", "2026-12-21"), task("done", "2026-12-10", "done")],
    );
    expect(jobs.map((j) => [j.kind, "visit" in j ? j.visit.id : j.task.id])).toEqual([
      ["sent_back", "back"],
      ["overdue", "late"],
      ["to_submit", "today"],
      ["due_today", "due"],
    ]);
    // The reviewer's words go with the log sent back, as the To do line under it.
    const back = jobs[0]!;
    expect("visit" in back && back.reviewer?.words).toBe("Add the parent who was there.");
  });

  it("TASK-04 D-132 Due soon keeps only the tasks due after today and within a week; To do has the rest", () => {
    expect(dueLater([task("due", TODAY), task("late", "2026-12-15", "overdue"), task("later", "2026-12-21"), task("far", "2026-12-28")], TODAY).map((t) => t.id)).toEqual(["later"]);
  });

  it("D-132 nothing to do is an empty To do, so the home says it looked", () => {
    expect(todayJobs(day({}), [])).toEqual([]);
  });
});

describe("VISIT-01 the day on one line (D-173)", () => {
  const drive = (stopId: string, minutes: number) => ({ stopId, minutes, miles: 5, estimated: true, leaveBy: "09:00", done: false });

  it("VISIT-01 runs in whole hours around the first drive, the last stop and the time now", () => {
    const stops = dayStops(day({ visits: [visit("a", "09:30", "10:30"), visit("b", "12:00", "14:15")], drives: [drive("a", 20)] }));
    const strip = dayStrip(stops, at("11:00"));
    expect([strip.from, strip.to]).toEqual(["09:00", "15:00"]);
    expect(strip.blocks.map((b) => Math.round(b.at))).toEqual([8, 50]);
    expect(Math.round(strip.now!)).toBe(33);
    expect(strip.blocks[0]!.drive!.at).toBeCloseTo((10 / 360) * 100);
    expect(strip.blocks[1]!.drive).toBeNull();
  });

  it("VISIT-01 a drive never runs under the stop before it, and a stop past midnight ends at the end of the day", () => {
    const stops = dayStops(day({ visits: [visit("a", "20:00", "22:00"), { ...visit("b", "22:10", "01:00"), scheduledEnd: at("01:00", "2026-12-19") } as VisitSummary], drives: [drive("b", 45)] }));
    const strip = dayStrip(stops, at("20:30"));
    const [a, b] = strip.blocks;
    expect(b!.drive!.at).toBeCloseTo(a!.at + a!.width);
    expect(b!.at + b!.width).toBeCloseTo(100);
    expect(strip.to).toBe("23:59");
  });
});
