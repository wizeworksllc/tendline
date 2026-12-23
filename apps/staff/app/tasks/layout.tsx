import { TaskDoneProvider } from "./done";

/** The Undo bar outlives the row it came from, so it is held above the list and the task. */
export default function TasksLayout({ children }: { children: React.ReactNode }) {
  return <TaskDoneProvider>{children}</TaskDoneProvider>;
}
