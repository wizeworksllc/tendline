"use server";

import { redirect } from "next/navigation";
import type { ApiError } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/library/questions";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** CONTENT-10: a question to the office. The page shows it once sent. */
export async function askQuestion(prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await submit(prev, form, { path: "/questions", method: "POST", body: { question: text(form, "question") }, refresh: BASE });
  if (state.error || state.warning || !res.ok) return state;
  const { id } = (await res.json()) as { id: string };
  redirect(`${BASE}/${id}`);
}

/** CONTENT-10: Owner and Operations answer, or change the answer. */
export async function answerQuestion(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/questions/${encodeURIComponent(id)}/answer`, method: "POST", body: { answer: text(form, "answer") }, refresh: BASE })).state;
}

/** CONTENT-10: the answer as a draft library guide; opens it in the editor. Returns why it was refused. */
export async function makeGuide(id: string): Promise<string | null> {
  const res = await api(`/questions/${encodeURIComponent(id)}/guide`, { method: "POST", body: "{}" });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /questions/:id/guide failed with ${res.status}`);
  const { id: guide } = (await res.json()) as { id: string };
  redirect(`/library/${guide}/edit`);
}
