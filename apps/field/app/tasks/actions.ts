"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

/** TASK-02, TASK-03: the consultant marks a task done, with a note if they want. A repeating task makes the next. */
export async function finishTask(id: string, _prev: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const note = String(form.get("note") ?? "").trim();
  const res = await api(`/tasks/${encodeURIComponent(id)}/done`, { method: "POST", body: JSON.stringify({ note }) });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { error: body?.error?.message ?? (await getWords()).t.tasks.notSaved };
  }
  revalidatePath("/", "layout");
  redirect("/tasks");
}
