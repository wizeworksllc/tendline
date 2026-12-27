import { cache } from "react";
import type { MyTaskTab, MyTaskTabs, Task, TaskList } from "@tendline/contracts";
import { api } from "@/lib/api";
import { TASK_ASK, type TaskPlace } from "@/lib/tasks";

/** TASK-04: the consultant's own tasks, soonest due first unless `place` sorts them. */
export async function getMyTasks(tab: MyTaskTab, place: TaskPlace = {}): Promise<TaskList> {
  const asked = Object.entries({ ...TASK_ASK[tab], ...place }).filter(([, v]) => v) as [string, string][];
  const res = await api(`/tasks?${new URLSearchParams(asked)}`);
  if (!res.ok) throw new Error(`GET /tasks failed with ${res.status}`);
  return (await res.json()) as TaskList;
}

/** TASK-04: what is overdue and due today, and how many each open tab holds. */
export const getMyTaskTabs = cache(async (): Promise<MyTaskTabs> => {
  const res = await api("/tasks/mine/counts");
  if (!res.ok) throw new Error(`GET /tasks/mine/counts failed with ${res.status}`);
  return (await res.json()) as MyTaskTabs;
});

/** One task, or null when it was removed or is not this person's to see. */
export const getTask = cache(async (id: string): Promise<Task | null> => {
  const res = await api(`/tasks/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /tasks/:id failed with ${res.status}`);
  return (await res.json()) as Task;
});
