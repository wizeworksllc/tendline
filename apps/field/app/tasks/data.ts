import { cache } from "react";
import type { MyTaskCounts, Task, TaskList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TASK-04: the consultant's own open tasks, soonest due first. */
export const getMyTasks = cache(async (): Promise<TaskList> => {
  const res = await api("/tasks?view=mine");
  if (!res.ok) throw new Error(`GET /tasks failed with ${res.status}`);
  return (await res.json()) as TaskList;
});

/** TASK-04: overdue and due today, for the line on Me. */
export const getMyTaskCounts = cache(async (): Promise<MyTaskCounts> => {
  const res = await api("/tasks/mine/counts");
  if (!res.ok) throw new Error(`GET /tasks/mine/counts failed with ${res.status}`);
  return (await res.json()) as MyTaskCounts;
});

/** One task, or null when it was removed or is not this person's to see. */
export const getTask = cache(async (id: string): Promise<Task | null> => {
  const res = await api(`/tasks/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /tasks/:id failed with ${res.status}`);
  return (await res.json()) as Task;
});
