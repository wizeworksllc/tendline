"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

/** CONTENT-10: a question to the office; opens it once sent. */
export async function askQuestion(_prev: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const question = String(form.get("question") ?? "").trim();
  const res = await api("/questions", { method: "POST", body: JSON.stringify({ question }) });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { error: body?.error?.message ?? (await getWords()).t.questions.notSent };
  }
  const { id } = (await res.json()) as { id: string };
  revalidatePath("/library", "layout");
  redirect(`/library/questions/${id}`, RedirectType.replace);
}
