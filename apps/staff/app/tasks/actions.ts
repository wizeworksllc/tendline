"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ApiError, TaskInput, TaskRepeat } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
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
