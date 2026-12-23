"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ApiError, TaskInput, TaskRepeat } from "@tendline/contracts";
import { startConversation } from "@/app/conversations/actions";
import { api } from "@/lib/api";
import { initialFormState, type FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { submit } from "@/lib/submit";

const BASE = "/tasks";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** The dialog's fields as the API takes them. A crisis follow-up sends only what it may change. */
const fields = (form: FormData, crisis: boolean): Partial<TaskInput> => ({
  ...(crisis ? {} : { title: text(form, "title"), clientId: text(form, "clientId") || null, repeat: (text(form, "repeat") || "none") as TaskRepeat }),
  notes: text(form, "notes"),
  dueOn: text(form, "dueOn"),
  assigneeId: text(form, "assigneeId"),
});

/** TASK-01: a new task. The page shows it once saved. */
export async function addTask(prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body: fields(form, false), refresh: BASE });
  if (state.error || state.warning || !res.ok) return state;
  const { id } = (await res.json()) as { id: string };
  redirect(`${BASE}/${id}${text(form, "back") ? `?${text(form, "back")}` : ""}`);
}

export async function editTask(id: string, crisis: boolean, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}`, method: "PATCH", body: fields(form, crisis), refresh: BASE })).state;
}

/** TASK-02, TASK-03: done, with an optional note. A repeating task makes the next. */
export async function finishTask(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${encodeURIComponent(id)}/done`, method: "POST", body: { note: text(form, "note") }, refresh: "/" })).state;
}

/** TASK-01: removes an open task. Returns why it was refused, or goes back to the list. */
export async function removeTask(id: string, back: string): Promise<string | null> {
  const res = await api(`${BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`DELETE /tasks/:id failed with ${res.status}`);
  revalidatePath(BASE, "layout");
  redirect(back.startsWith(BASE) ? back : BASE);
}

/** Null when it went through, or why not. The sidebar's count and Today follow. */
async function send(path: string, method: "POST" | "PATCH", body: object, fallback: string): Promise<string | null> {
  const res = await api(`${BASE}/${path}`, { method, body: JSON.stringify(body) });
  if (!res.ok) return ((await res.json().catch(() => null)) as ApiError | null)?.error?.message ?? fallback;
  revalidatePath("/", "layout");
  return null;
}

/** TASK-02, TASK-03 (D-137): done from the tick or the task's foot, with a note if they want. A repeating task makes the next. */
export async function markDone(id: string, note: string): Promise<string | null> {
  return send(`${encodeURIComponent(id)}/done`, "POST", { note }, (await getWords()).t.taskView.notSaved);
}

/** TASK-02: takes "done" back, for a few minutes. */
export async function reopenTask(id: string): Promise<string | null> {
  const { t } = await getWords();
  return (await send(`${encodeURIComponent(id)}/reopen`, "POST", {}, t.taskView.tooLate)) && t.taskView.tooLate;
}

/** TASK-01 (D-98): a new due day for a task someone gave the reader; its maker gets a notice. */
export async function moveTask(id: string, dueOn: string): Promise<string | null> {
  return send(encodeURIComponent(id), "PATCH", { dueOn }, (await getWords()).t.taskView.notSaved);
}

/** MSG-01: opens the one-to-one conversation with the person at the other end of the task. */
export async function messagePerson(staffId: string): Promise<string | null> {
  const form = new FormData();
  form.set("staffIds", staffId);
  return (await startConversation(initialFormState, form)).error ?? null;
}
