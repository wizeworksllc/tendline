// The Tasks page's own rules (TASK-03, TASK-04, D-98): which tab a task is on,
// the groups of the list, and the days offered for a new due day.
import type { MyTaskTab, Task } from "@tendline/contracts";

/** The tab a task sits on for this reader: their own to do or done, or one they gave. */
export const tabOf = (task: Pick<Task, "assignee" | "done">, me: string): MyTaskTab => (task.assignee.id !== me ? "made" : task.done ? "done" : "todo");

/** The list's address, keeping the page of a long list. */
export function listHref(tab: MyTaskTab, page = 1): string {
  const query = new URLSearchParams({ ...(tab === "todo" ? {} : { tab }), ...(page > 1 ? { page: String(page) } : {}) });
  return query.size ? `/tasks?${query}` : "/tasks";
}

export const taskHref = (id: string, page = 1) => `/tasks/${id}${page > 1 ? `?page=${page}` : ""}`;

// D-137: the groups, late days and quick days are the shared Tasks part's, so both apps say the same.
export { daysLate, groupTasks, quickDays, type TaskGroup } from "@tendline/ui/tasks";
