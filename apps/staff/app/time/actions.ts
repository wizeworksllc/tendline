"use server";

import type { TimeEntryInput, TimeSendBack } from "@tendline/contracts";
import { hoursWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { fieldRefused, submit } from "@/lib/submit";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const entry = (form: FormData): TimeEntryInput => ({
  kindId: text(form, "kindId"),
  clientId: text(form, "clientId") || null,
  day: text(form, "day"),
  start: text(form, "start"),
  end: text(form, "end"),
  note: text(form, "note") || null,
});

/** TIME-01: log time outside visits. */
export async function logTime(prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: "/me/time", method: "POST", body: entry(form), refresh: "/time" })).state;
}

/** TIME-01, TIME-03: change an entry not yet approved; it goes to the supervisor again. */
export async function editTime(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/me/time/${encodeURIComponent(id)}`, method: "PATCH", body: entry(form), refresh: "/time" })).state;
}

/** TIME-01: take back an entry not yet approved. */
export async function removeTime(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/me/time/${encodeURIComponent(id)}`, method: "DELETE", refresh: "/time" })).state;
}

/** TIME-03: approve someone's time. */
export async function approveTime(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/time/${encodeURIComponent(id)}/approve`, method: "POST", body: {}, refresh: "/time" })).state;
}

/** TIME-03: send it back with what to fix. */
export async function sendBackTime(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: TimeSendBack = { note: text(form, "note") };
  if (!body.note) {
    const { lang } = await getWords();
    return fieldRefused(prev, form, { note: hoursWords(lang).office.whyNeeded });
  }
  return (await submit(prev, form, { path: `/time/${encodeURIComponent(id)}/send-back`, method: "POST", body, refresh: "/time" })).state;
}

/** TIME-03 (D-103): approve the ticked entries with one press. The form carries one "id" per entry. */
export async function approveManyTime(prev: FormState, form: FormData): Promise<FormState> {
  const ids = form.getAll("id").map(String).filter(Boolean);
  return (await submit(prev, form, { path: "/time/approve", method: "POST", body: { ids }, refresh: "/time" })).state;
}
