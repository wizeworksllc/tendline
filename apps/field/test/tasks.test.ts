// The Tasks page's rules (TASK-03, TASK-04).
import { describe, expect, it } from "vitest";
import { daysLate, groupTasks, listHref, quickDays, tabOf, taskHref } from "@/lib/tasks";

const FRIDAY = "2026-12-18";
const open = (dueOn: string) => ({ dueOn, done: null });
const done = (day: string) => ({ dueOn: FRIDAY, done: { at: { day, time: "10:00" }, by: "Dana Fixture", note: "" } });

describe("the Tasks page", () => {
  it("TASK-03 groups open tasks by when they are due, and leaves empty groups out", () => {
    const list = ["2026-12-16", "2026-12-18", "2026-12-19", "2026-12-25", "2026-12-26"].map(open);
    expect(groupTasks(list, FRIDAY).map((g) => [g.group, g.tasks.map((x) => x.dueOn)])).toEqual([
      ["overdue", ["2026-12-16"]],
      ["today", ["2026-12-18"]],
      ["week", ["2026-12-19", "2026-12-25"]],
      ["later", ["2026-12-26"]],
    ]);
    expect(groupTasks([], FRIDAY)).toEqual([]);
  });

  it("TASK-04 groups done tasks by this week, from Monday, and earlier", () => {
    expect(groupTasks([done("2026-12-17"), done("2026-12-14"), done("2026-12-13")], FRIDAY).map((g) => [g.group, g.tasks.length])).toEqual([
      ["thisWeek", 2],
      ["earlier", 1],
    ]);
  });

  it("TASK-03 counts the days a task is late", () => {
    expect(daysLate("2026-12-17", FRIDAY)).toBe(1);
    expect(daysLate("2026-11-30", FRIDAY)).toBe(18);
    expect(daysLate(FRIDAY, FRIDAY)).toBe(0);
    expect(daysLate("2026-12-20", FRIDAY)).toBe(0);
  });

  it("TASK-04 puts a task on the reader's tab and keeps the page of a long list", () => {
    const task = { assignee: { id: "me", name: "Dana Fixture" }, done: null };
    expect(tabOf(task, "me")).toBe("todo");
    expect(tabOf({ ...task, done: done(FRIDAY).done }, "me")).toBe("done");
    expect(tabOf(task, "someone")).toBe("made");
    expect(listHref("todo")).toBe("/tasks");
    expect(listHref("made", { page: "2" })).toBe("/tasks?tab=made&page=2");
    expect(taskHref("x", { page: "3" })).toBe("/tasks/x?page=3");
  });

  it("TASK-01 offers Monday as a due day, unless it is tomorrow", () => {
    expect(quickDays(FRIDAY).map((x) => x.day)).toEqual(["2026-12-18", "2026-12-19", "2026-12-21"]);
    // On a Sunday, Monday is tomorrow; on a Monday, it is the next one.
    expect(quickDays("2026-12-20").map((x) => x.key)).toEqual(["today", "tomorrow"]);
    expect(quickDays("2026-12-21").at(-1)).toEqual({ key: "monday", day: "2026-12-28" });
  });
});
