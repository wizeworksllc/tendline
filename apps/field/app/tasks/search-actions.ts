"use server";

import { TASK_SORT_START, TASK_SORTS, listSort, type MyTaskTab, type TaskList } from "@tendline/contracts";
import { taskPage, type TaskRowsPage } from "@tendline/ui/tasks";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { signedIn } from "@/lib/session";
import { taskClient } from "@/lib/task-client";
import { TASK_ASK, type TaskPlace } from "@/lib/tasks";

/** TASK-04, D-159: the tasks with the words typed in the search bar. They go in the request's body: a name is never in an address. */
export async function findMyTasks(tab: MyTaskTab, place: TaskPlace, q: string): Promise<TaskRowsPage> {
  const [res, me, { t, f, terms }] = await Promise.all([api("/tasks/search", { method: "POST", body: JSON.stringify({ ...TASK_ASK[tab], ...place, q }) }), signedIn(), getWords()]);
  if (!res.ok) throw new Error(`POST /tasks/search failed with ${res.status}`);
  const list = (await res.json()) as TaskList;
  const sort = listSort(place.sort, TASK_SORTS, TASK_SORT_START);
  return taskPage(list, { me: me.id, today: list.today, f, w: t.tasks, repeats: terms.taskRepeat, mixed: tab === "mine", grouped: sort.key === "due" && !sort.down, clientName: (task) => taskClient(task, t.tasks.hiddenClient) });
}
