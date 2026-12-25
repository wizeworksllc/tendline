import { notFound } from "next/navigation";
import { getTask } from "@/app/tasks/data";
import { TaskDoneProvider } from "@/components/tasks/done-bar";
import { TaskPanel } from "@/components/tasks/task-panel";
import { signedIn } from "@/lib/session";
import { readerToday } from "@/lib/zone";

/** D-152: a task opened from another page, beside that page. On Tasks it opens in its own place (D-137). */
export default async function TaskBeside({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [task, me, today] = await Promise.all([getTask(id), signedIn(), readerToday()]);
  if (!task) notFound();
  return (
    <TaskDoneProvider>
      <TaskPanel key={task.id} task={task} me={me.id} today={today} back="/tasks" beside />
    </TaskDoneProvider>
  );
}
