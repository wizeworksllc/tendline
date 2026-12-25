import { notFound } from "next/navigation";
import { TaskDoneProvider } from "@/app/tasks/done";
import { getTask, taskOptions } from "@/app/tasks/data";
import { TaskPanel } from "@/app/tasks/task-panel";
import { currentUser } from "@/lib/session";
import { readerToday } from "@/lib/zone";

/** D-152: a task opened from another page, beside that page. On Tasks it opens in its own place (D-137). */
export default async function TaskBeside({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [task, options, me, today] = await Promise.all([getTask(id), taskOptions(), currentUser(), readerToday()]);
  if (!task) notFound();
  return (
    <TaskDoneProvider>
      <TaskPanel key={task.id} task={task} options={options} back="/tasks" me={me?.id ?? null} today={today} beside />
    </TaskDoneProvider>
  );
}
