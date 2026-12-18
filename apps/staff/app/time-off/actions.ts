"use server";

import type { TimeOffDecision, TimeOffInput } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { fieldRefused, submit } from "@/lib/submit";
import { revalidatePath } from "next/cache";
import type { ApiError } from "@tendline/contracts";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** PTO-01: ask for time off. Part of a day sends the times; whole days send none. */
export async function askTimeOff(prev: FormState, form: FormData): Promise<FormState> {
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
  return (await submit(prev, form, { path: "/me/time-off", method: "POST", body, refresh: "/time-off" })).state;
}

/** PTO-01: take back a request not decided, or approved time off not paid. Returns why it was refused, or null. */
export async function withdrawTimeOff(id: string): Promise<string | null> {
  const res = await api(`/me/time-off/${encodeURIComponent(id)}/withdraw`, { method: "POST" });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /me/time-off/:id/withdraw failed with ${res.status}`);
  revalidatePath("/time-off", "layout");
  return null;
}

/** PTO-02: approve. */
export async function approveTimeOff(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/time-off/${encodeURIComponent(id)}/approve`, method: "POST", body: {}, refresh: "/time-off" })).state;
}

/** PTO-02: decline with the reason. */
export async function declineTimeOff(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: TimeOffDecision = { note: text(form, "note") };
  if (!body.note) {
    const { lang } = await getWords();
    return fieldRefused(prev, form, { note: hoursWords(lang).off.reasonNeeded });
  }
  return (await submit(prev, form, { path: `/time-off/${encodeURIComponent(id)}/decline`, method: "POST", body, refresh: "/time-off" })).state;
}
