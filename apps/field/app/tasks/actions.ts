"use server";

import { revalidatePath } from "next/cache";
import type { ApiError, TaskInput, TaskOptions } from "@tendline/contracts";
import { startConversation } from "@/app/conversations/actions";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

/** Null when it was saved, or why not. */
type Saved = Promise<string | null>;

async function send(path: string, method: "POST" | "PATCH" | "DELETE", body?: object): Saved {
  const res = await api(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!res.ok) return ((await res.json().catch(() => null)) as ApiError | null)?.error?.message ?? (await getWords()).t.tasks.notSaved;
  // The sidebar's count and Today's card follow.
  revalidatePath("/", "layout");
  return null;
}
const at = (id: string) => `/tasks/${encodeURIComponent(id)}`;

/** TASK-02, TASK-03: done, with a note if they want. A repeating task makes the next. */
export async function finishTask(id: string, note: string): Saved {
  return send(`${at(id)}/done`, "POST", { note });
}

/** TASK-02: takes "done" back, for a few minutes. */
export async function undoTask(id: string): Saved {
  return (await send(`${at(id)}/reopen`, "POST", {})) && (await getWords()).t.tasks.tooLate;
}

/** TASK-01: a new task, or a change to one (only what is sent changes). */
export async function saveTask(id: string | null, input: Partial<TaskInput>): Saved {
  return id ? send(at(id), "PATCH", input) : send("/tasks", "POST", input);
}

export async function removeTask(id: string): Saved {
  return send(at(id), "DELETE");
}

/** TASK-01: who a task can go to, and the individuals this person may name. Read when the form opens, not before. */
export async function taskOptions(): Promise<TaskOptions> {
  const res = await api("/tasks/options");
  if (!res.ok) throw new Error(`GET /tasks/options failed with ${res.status}`);
  return (await res.json()) as TaskOptions;
}

/** MSG-01: opens the one-to-one conversation with the person at the other end of the task. */
export async function messagePerson(staffId: string): Saved {
  const form = new FormData();
  form.set("staffIds", staffId);
  return (await startConversation(null, form))?.error ?? null;
}
