import type { Task, TaskState } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { clientName } from "@/lib/format";

/** TASK-03: late is red, due within two days amber, later and done quiet. */
export const TASK_TONE: Record<TaskState, Tone> = { overdue: "error", due_soon: "warning", open: "muted", done: "ok" };

/** CLIENT-01: the client as this app names one ("Ana R."), initials when the reader may not see the name, or said to be hidden. */
export const taskClient = (task: Pick<Task, "client" | "clientHidden">, hidden: string): string | null =>
  task.client ? (task.client.named ? clientName(task.client) : `${task.client.firstName.charAt(0)}.${task.client.lastName.charAt(0)}.`) : task.clientHidden ? hidden : null;
