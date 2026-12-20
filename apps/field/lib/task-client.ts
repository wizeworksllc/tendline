import type { Task } from "@tendline/contracts";
import { clientName } from "@/lib/format";

/** CLIENT-01: the client as this app names one ("Ana R."), initials when the reader may not see the name, or said to be hidden. */
export const taskClient = (task: Pick<Task, "client" | "clientHidden">, hidden: string): string | null =>
  task.client ? (task.client.named ? clientName(task.client) : `${task.client.firstName.charAt(0)}.${task.client.lastName.charAt(0)}.`) : task.clientHidden ? hidden : null;
