"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { CrisisCallInput, FollowUpKind, OnCallWeekInput } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const BASE = "/crisis";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const all = (form: FormData, key: string) => form.getAll(key).map((v) => String(v));

/** CRISIS-01: the week's shifts that have not ended, read from the editor's rows in their order on screen. */
export async function saveRoster(week: string, prev: FormState, form: FormData): Promise<FormState> {
  const staff = all(form, "staffId");
  const startDay = all(form, "startDay");
  const startTime = all(form, "startTime");
  const endDay = all(form, "endDay");
  const endTime = all(form, "endTime");
  const body: OnCallWeekInput = {
    week,
    shifts: staff.map((staffId, i) => ({
      staffId,
      start: { day: startDay[i] ?? "", time: startTime[i] ?? "" },
      end: { day: endDay[i] ?? "", time: endTime[i] ?? "" },
    })),
  };
  return (await submit(prev, form, { path: "/on-call", method: "PUT", body, refresh: BASE })).state;
}

/** CRISIS-02: log the call, then go back to the crisis line where it now shows first. */
export async function logCall(prev: FormState, form: FormData): Promise<FormState> {
  const minutes = text(form, "minutes");
  if (minutes && !/^\d{1,3}$/.test(minutes)) return refused(prev, form, (await getWords()).t.office.crisis.call.wholeMinutes);
  const followUp = (text(form, "followUp") || "none") as FollowUpKind;
  const body: CrisisCallInput = {
    clientId: text(form, "clientId"),
    takenBy: text(form, "takenBy"),
    receivedAt: { day: text(form, "day"), time: text(form, "time") },
    minutes: minutes ? Number(minutes) : null,
    caller: text(form, "caller"),
    callerLanguage: (text(form, "callerLanguage") || null) as CrisisCallInput["callerLanguage"],
    concerns: form.getAll("concerns").map((v) => String(v)) as CrisisCallInput["concerns"],
    stepsUsed: form.getAll("stepsUsed").map((v) => String(v)),
    situation: text(form, "situation"),
    actions: text(form, "actions"),
    outcome: text(form, "outcome") as CrisisCallInput["outcome"],
    followUp,
    followUpStaffId: followUp === "none" ? null : text(form, "followUpStaffId") || null,
    followUpNote: followUp === "none" ? "" : text(form, "followUpNote"),
  };
  const { state } = await submit(prev, form, { path: "/crisis-calls", method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}?logged=1`);
}

/** CRISIS-04: the follow-up is done. */
export async function markFollowUpDone(id: string): Promise<void> {
  const res = await api(`/crisis-calls/${encodeURIComponent(id)}/follow-up-done`, { method: "POST", body: "{}" });
  if (!res.ok) throw new Error(`POST /crisis-calls/:id/follow-up-done failed with ${res.status}`);
  revalidatePath(BASE, "layout");
}
