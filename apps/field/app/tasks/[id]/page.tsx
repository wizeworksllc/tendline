import { TasksScreen } from "@/components/tasks/tasks-screen";
import { getWords } from "@/lib/lang";
import { taskPlace } from "@/lib/tasks";

export async function generateMetadata() {
  return { title: (await getWords()).t.tasks.title };
}

/** TASK-01 to TASK-03: one task. A notice about a task opens here; the address holds only the task's id. */
export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  return <TasksScreen id={id} place={taskPlace(raw)} />;
}
