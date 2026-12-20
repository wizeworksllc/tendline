import { TaskDoneProvider } from "@/components/tasks/done-bar";

/** The "Done … Undo" bar goes with the person from a task back to the list, so it is kept above both (TASK-02). */
export default function TasksLayout({ children }: { children: React.ReactNode }) {
  return <TaskDoneProvider>{children}</TaskDoneProvider>;
}
