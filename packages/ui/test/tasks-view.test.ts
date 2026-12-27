import { describe, expect, it } from "vitest";
import type { Task } from "@tendline/contracts";
import { fieldFormat, fieldWords, terms } from "@tendline/i18n";
import { dueText, mondayOf, otherPerson, quickDays, taskRows } from "../src/components/tasks/view.ts";

// Synthetic colleagues and individuals only.
const f = fieldFormat("en");
const w = fieldWords("en").tasks;
const repeats = terms("en").taskRepeat;
const today = "2026-12-23"; // a Wednesday
const ME = "s-me";
const at = (day: string) => ({ day, time: "10:00" });

const task = (over: Partial<Task>): Task => ({
  id: "t1",
  title: "Renew CPR card",
  notes: "",
  dueOn: today,
  state: "due_soon",
  repeat: "none",
  assignee: { id: ME, name: "Tara Lund" },
  createdBy: { id: ME, name: "Tara Lund" },
  client: null,
  clientHidden: false,
  fromCrisisCall: false,
  crisisCall: null,
  fromIncident: false,
  incident: null,
  done: null,
  createdAt: at("2026-12-20"),
  can: { edit: true, remove: true, finish: true },
  ...over,
});

describe("the shared Tasks list (D-137)", () => {
  it("TASK-03 D-137 says how late, Today, the weekday this week, else the short date", () => {
    expect(dueText({ dueOn: "2026-12-21", done: null }, today, f, w)).toEqual({ text: "2 days late", tone: "late" });
    expect(dueText({ dueOn: today, done: null }, today, f, w)).toEqual({ text: "Today", tone: "today" });
    expect(dueText({ dueOn: "2026-12-24", done: null }, today, f, w).text).toBe("Tomorrow");
    expect(dueText({ dueOn: "2026-12-25", done: null }, today, f, w).text).toBe("Fri");
    expect(dueText({ dueOn: "2027-01-08", done: null }, today, f, w).text).toBe("Jan 8");
  });

  it("TASK-04 D-137 says who a task is from or for, with the individual, and lets only its holder tick it", () => {
    const given = task({ id: "t2", createdBy: { id: "s2", name: "Harpreet Mann" }, client: { id: "c1", firstName: "Hector", lastName: "Ruiz", named: true }, dueOn: "2026-12-21", repeat: "weekly" });
    const gave = task({ id: "t3", assignee: { id: "s3", name: "Alyssa Kimura" } });
    const [overdue, todays] = taskRows([given, gave], { me: ME, today, f, w, repeats });
    expect(overdue!.heading).toBe("Overdue");
    expect(overdue!.rows[0]).toMatchObject({ meta: "From Harpreet Mann · Hector Ruiz", repeat: "Every week", due: "2 days late", tone: "late" });
    expect(overdue!.rows[0]!.doable?.id).toBe("t2");
    expect(todays!.rows[0]).toMatchObject({ meta: "For Alyssa Kimura", doable: null });
  });

  it("TASK-04 D-139 says which tasks are done in a list that has open ones too", () => {
    const done = (id: string, day: string) => task({ id, done: { at: at(day), by: "Tara Lund", note: "" } });
    const list = [task({}), done("t2", "2026-12-22"), done("t3", "2026-11-02")];
    const headings = (mixed: boolean) => taskRows(list, { me: ME, today, f, w, repeats, mixed }).map((g) => g.heading);
    expect(headings(true)).toEqual(["Today", "Done this week", "Done earlier"]);
    expect(headings(false)).toEqual(["Today", "This week", "Earlier"]);
    // D-159: in another order than the due days, the list has no headings.
    expect(taskRows(list, { me: ME, today, f, w, repeats, grouped: false }).map((g) => [g.heading, g.rows.length])).toEqual([[null, 3]]);
  });

  it("CLIENT-01 D-137 shows initials when the reader may not see the name, and each app may name the individual its own way", () => {
    const hidden = task({ client: { id: "c1", firstName: "Hector", lastName: "Ruiz", named: false } });
    expect(taskRows([hidden], { me: ME, today, f, w, repeats })[0]!.rows[0]!.meta).toBe("From you · H.R.");
    const short = taskRows([task({ client: { id: "c1", firstName: "Hector", lastName: "Ruiz", named: true } })], { me: ME, today, f, w, repeats, clientName: () => "Hector R." });
    expect(short[0]!.rows[0]!.meta).toBe("From you · Hector R.");
  });

  it("MSG-01 D-137 writes to the person at the other end, and to no one for one's own task", () => {
    expect(otherPerson(task({ createdBy: { id: "s2", name: "Harpreet Mann" } }), ME)?.name).toBe("Harpreet Mann");
    expect(otherPerson(task({ assignee: { id: "s3", name: "Alyssa Kimura" } }), ME)?.name).toBe("Alyssa Kimura");
    expect(otherPerson(task({}), ME)).toBeNull();
  });

  it("TASK-01 offers today, tomorrow and next Monday, counted from the week's Monday", () => {
    expect(mondayOf(today)).toBe("2026-12-21");
    expect(quickDays(today).map((d) => d.day)).toEqual(["2026-12-23", "2026-12-24", "2026-12-28"]);
  });
});
