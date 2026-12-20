// The Tasks page's own rules (TASK-03, TASK-04, D-98): which tab a task is on,
// the groups of the list, and the days offered for a new due day.
import type { MyTaskTab, Task } from "@tendline/contracts";
import { addDays, daysFrom, mondayOf } from "./days";

/** The tab a task sits on for this reader: their own to do or done, or one they gave. */
export const tabOf = (task: Pick<Task, "assignee" | "done">, me: string): MyTaskTab => (task.assignee.id !== me ? "made" : task.done ? "done" : "todo");

/** The list's address, keeping the page of a long list. */
export function listHref(tab: MyTaskTab, page = 1): string {
  const query = new URLSearchParams({ ...(tab === "todo" ? {} : { tab }), ...(page > 1 ? { page: String(page) } : {}) });
  return query.size ? `/tasks?${query}` : "/tasks";
}

export const taskHref = (id: string, page = 1) => `/tasks/${id}${page > 1 ? `?page=${page}` : ""}`;

/** How many days a due day is past; 0 when it is today or later. */
export const daysLate = (dueOn: string, today: string) => (dueOn < today ? daysFrom(dueOn, today).length - 1 : 0);

export type TaskGroup = "overdue" | "today" | "week" | "later" | "thisWeek" | "earlier";

const groupOf = (task: Pick<Task, "dueOn" | "done">, today: string): TaskGroup => {
  if (task.done) return task.done.at.day >= mondayOf(today) ? "thisWeek" : "earlier";
  if (task.dueOn < today) return "overdue";
  if (task.dueOn === today) return "today";
  return task.dueOn <= addDays(today, 7) ? "week" : "later";
};

/** The rows under their headings, in the order the API gave them; a heading with no rows is left out. */
export function groupTasks<T extends Pick<Task, "dueOn" | "done">>(tasks: T[], today: string): { group: TaskGroup; tasks: T[] }[] {
  const out: { group: TaskGroup; tasks: T[] }[] = [];
  for (const task of tasks) {
    const group = groupOf(task, today);
    const last = out.at(-1);
    if (last?.group === group) last.tasks.push(task);
    else out.push({ group, tasks: [task] });
  }
  return out;
}

/** The due days offered as one tap: today, tomorrow and the next Monday, unless that is tomorrow. */
export function quickDays(today: string): { key: "today" | "tomorrow" | "monday"; day: string }[] {
  const tomorrow = addDays(today, 1);
  const monday = addDays(mondayOf(today), 7);
  return [{ key: "today", day: today }, { key: "tomorrow", day: tomorrow }, ...(monday === tomorrow ? [] : [{ key: "monday" as const, day: monday }])];
}
