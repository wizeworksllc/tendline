import { cache } from "react";
import type { MyTaskTabs, Task, TaskList, TaskOptions, TaskQuery } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TASK-04: one page of tasks under a view and filters. The API audits a read that names clients. */
export async function listTasks(q: TaskQuery): Promise<TaskList> {
  const params = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/tasks${params.size ? `?${params}` : ""}`);
  if (!res.ok) throw new Error(`GET /tasks failed with ${res.status}`);
  return (await res.json()) as TaskList;
}

/** One task, or null when it is gone or not the reader's to see. */
export const getTask = cache(async (id: string): Promise<Task | null> => {
  const res = await api(`/tasks/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /tasks/:id failed with ${res.status}`);
  return (await res.json()) as Task;
});

/** Who a task can go to, and the clients the reader may name on one. */
export const taskOptions = cache(async (): Promise<TaskOptions> => {
  const res = await api("/tasks/options");
  if (!res.ok) throw new Error(`GET /tasks/options failed with ${res.status}`);
  return (await res.json()) as TaskOptions;
});

/** TASK-04: the reader's own tasks overdue or due today, for Today, and how many To do and Given by me hold. */
export const myTaskCounts = cache(async (): Promise<MyTaskTabs> => {
  const res = await api("/tasks/mine/counts");
  if (!res.ok) throw new Error(`GET /tasks/mine/counts failed with ${res.status}`);
  return (await res.json()) as MyTaskTabs;
});
