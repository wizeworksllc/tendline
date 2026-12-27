// The Tasks page's own rules (TASK-03, TASK-04, D-98): which tab a task is on,
// the groups of the list, and the days offered for a new due day.
import type { MyTaskTab, Task, TaskQuery } from "@tendline/contracts";

/** The tab a task sits on for this reader: their own to do or done, or one they gave. */
export const tabOf = (task: Pick<Task, "assignee" | "done">, me: string): MyTaskTab => (task.assignee.id !== me ? "made" : task.done ? "done" : "todo");

/** What the API is asked for on each tab. */
export const TASK_ASK: Record<MyTaskTab, TaskQuery> = { todo: { view: "mine" }, done: { view: "mine", state: "done" }, made: { view: "made" }, mine: { view: "both", state: "all" } };

/** D-159: how the list is sorted and which page it is at, as the address keeps them. */
export type TaskPlace = Pick<TaskQuery, "sort" | "size" | "page">;
export const taskPlace = (raw: Record<string, string | undefined>): TaskPlace => ({ sort: raw.sort, size: raw.size, page: raw.page });

const withQuery = (path: string, q: Record<string, string | undefined>) => {
  const query = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  return query.size ? `${path}?${query}` : path;
};

/** The list's address, keeping its sort and the page of a long list. */
export const listHref = (tab: MyTaskTab, place: TaskPlace = {}) => withQuery("/tasks", { tab: tab === "todo" ? undefined : tab, ...place });

export const taskHref = (id: string, place: TaskPlace = {}) => withQuery(`/tasks/${id}`, { ...place });

// D-137: the groups, late days and quick days are the shared Tasks part's, so both apps say the same.
export { daysLate, groupTasks, quickDays, type TaskGroup } from "@tendline/ui/tasks";
