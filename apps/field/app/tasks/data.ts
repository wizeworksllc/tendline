import { cache } from "react";
import type { MyTaskTab, Task, TaskList } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TASK-04: the consultant's own tasks, soonest due first. */
export const getMyTasks = cache(async (tab: MyTaskTab): Promise<TaskList> => {
  const res = await api(tab === "made" ? "/tasks?view=made" : tab === "done" ? "/tasks?view=mine&state=done" : "/tasks?view=mine");
  if (!res.ok) throw new Error(`GET /tasks failed with ${res.status}`);
  return (await res.json()) as TaskList;
});

/** One task, or null when it was removed or is not this person's to see. */
export const getTask = cache(async (id: string): Promise<Task | null> => {
  const res = await api(`/tasks/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /tasks/:id failed with ${res.status}`);
  return (await res.json()) as Task;
});
