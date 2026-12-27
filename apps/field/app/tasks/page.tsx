import { MY_TASK_TABS } from "@tendline/contracts";
import { TasksScreen } from "@/components/tasks/tasks-screen";
import { getWords } from "@/lib/lang";
import { taskPlace } from "@/lib/tasks";

export async function generateMetadata() {
  return { title: (await getWords()).t.tasks.title };
}

/** TASK-04: the consultant's tasks: to do, done, the ones they gave someone else, and all of them. */
export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const asked = await searchParams;
  return <TasksScreen tab={MY_TASK_TABS.find((x) => x === asked.tab) ?? "todo"} place={taskPlace(asked)} />;
}
