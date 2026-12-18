"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ApiError, TimeEntryInput } from "@tendline/contracts";
import { api } from "@/lib/api";

export type TimeFormState = { error?: string; values?: Record<string, string> } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const values = (form: FormData) => Object.fromEntries(["kindId", "clientId", "day", "start", "end", "note"].map((k) => [k, text(form, k)]));

/** TIME-01: log time, or change an entry not yet approved; then back to the list. The API's words say what to fix. */
export async function saveTime(id: string | null, _prev: TimeFormState, form: FormData): Promise<TimeFormState> {
  const body: TimeEntryInput = { kindId: text(form, "kindId"), clientId: text(form, "clientId") || null, day: text(form, "day"), start: text(form, "start"), end: text(form, "end"), note: text(form, "note") || null };
  const res = await api(id ? `/me/time/${encodeURIComponent(id)}` : "/me/time", { method: id ? "PATCH" : "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { error: ((await res.json()) as ApiError).error.message, values: values(form) };
  if (!res.ok) throw new Error(`${id ? "PATCH" : "POST"} /me/time failed with ${res.status}`);
  revalidatePath("/time");
  revalidatePath("/me");
  redirect("/time");
}

/** TIME-01: take back an entry not yet approved. */
export async function removeTime(id: string): Promise<TimeFormState> {
  const res = await api(`/me/time/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 400) return { error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`DELETE /me/time/:id failed with ${res.status}`);
  revalidatePath("/time");
  revalidatePath("/me");
  redirect("/time");
}
