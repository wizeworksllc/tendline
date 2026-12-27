"use server";

import type { TaskList, TaskQuery } from "@tendline/contracts";
import { taskPage, type TaskRowsPage } from "@tendline/ui/tasks";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";

/** TASK-04, D-159: the tasks with the words typed in the search bar. They go in the request's body: a name is never in an address. */
export async function findTasks(f: TaskQuery & { q: string }, shape: { mixed: boolean; grouped: boolean }): Promise<TaskRowsPage> {
  const [res, user, { t, terms, f: fmt }] = await Promise.all([api("/tasks/search", { method: "POST", body: JSON.stringify(f) }), currentUser(), getWords()]);
  if (!res.ok) throw new Error(`POST /tasks/search failed with ${res.status}`);
  const list = (await res.json()) as TaskList;
  return taskPage(list, { me: user?.id ?? "", today: list.today, f: fmt, w: t.taskView, repeats: terms.taskRepeat, ...shape });
}
