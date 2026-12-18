"use server";

import { revalidatePath } from "next/cache";
import type { ApiError, TimeOffInput } from "@tendline/contracts";
import { api } from "@/lib/api";

export type TimeOffFormState = { error?: string; values?: Record<string, string>; sent?: number } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const values = (form: FormData) => Object.fromEntries(["kindId", "part", "firstDay", "lastDay", "start", "end", "note"].map((k) => [k, text(form, k)]));

/** PTO-01: ask for time off. The API's words say what to fix. */
export async function askTimeOff(prev: TimeOffFormState, form: FormData): Promise<TimeOffFormState> {
  const part = form.get("part") === "part";
  const firstDay = text(form, "firstDay");
  const body: TimeOffInput = {
    kindId: text(form, "kindId"),
    firstDay,
    lastDay: part ? firstDay : text(form, "lastDay") || firstDay,
    start: part ? text(form, "start") : null,
    end: part ? text(form, "end") : null,
    note: text(form, "note") || null,
  };
  const res = await api("/me/time-off", { method: "POST", body: JSON.stringify(body) });
  if (res.status === 400) return { error: ((await res.json()) as ApiError).error.message, values: values(form), sent: prev?.sent ?? 0 };
  if (!res.ok) throw new Error(`POST /me/time-off failed with ${res.status}`);
  revalidatePath("/time-off");
  revalidatePath("/me");
  return { sent: (prev?.sent ?? 0) + 1 };
}

/** PTO-01: take back a request not decided, or approved time off not paid. Returns why it was refused, or null. */
export async function withdrawTimeOff(id: string): Promise<string | null> {
  const res = await api(`/me/time-off/${encodeURIComponent(id)}/withdraw`, { method: "POST" });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /me/time-off/:id/withdraw failed with ${res.status}`);
  revalidatePath("/time-off");
  revalidatePath("/me");
  return null;
}
