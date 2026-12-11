"use server";

import type { NumberRule } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { refused, submit } from "@/lib/submit";

const send = async (prev: FormState, form: FormData, body: unknown) =>
  (await submit(prev, form, { path: "/settings/rules", method: "PATCH", body, refresh: "/settings/visit-verification" })).state;

/** The whole numbers in a form, or null when one is not a whole number. */
function numbers(form: FormData, keys: NumberRule[]): Partial<Record<NumberRule, number>> | null {
  const out: Partial<Record<NumberRule, number>> = {};
  for (const key of keys) {
    const typed = String(form.get(key) ?? "").replace(/[,\s]/g, "");
    if (!/^\d{1,4}$/.test(typed)) return null;
    out[key] = Number(typed);
  }
  return out;
}

/** VISIT-02: the limits each check uses. */
export async function updateChecks(prev: FormState, form: FormData): Promise<FormState> {
  const body = numbers(form, ["checkInRadiusMeters", "gpsAccuracyMeters", "scheduleWindowMinutes", "clockSkewMinutes"]);
  if (!body) return refused(prev, form, "Enter each limit as a whole number");
  return send(prev, form, body);
}

/** APPR-01: how many of a client's first visits a supervisor checks. */
export async function updateFirstVisits(prev: FormState, form: FormData): Promise<FormState> {
  const body = numbers(form, ["reviewFirstVisits"]);
  if (!body) return refused(prev, form, "Enter a whole number. 0 turns this off");
  return send(prev, form, body);
}

/** DASH-03: how many hours after check-out a note is overdue (D-41). */
export async function updateNoteDeadline(prev: FormState, form: FormData): Promise<FormState> {
  const body = numbers(form, ["noteOverdueHours"]);
  if (!body) return refused(prev, form, "Enter the hours as a whole number, for example 24");
  return send(prev, form, body);
}

/** APPR-01: whether a visit that passes every check is approved on its own. */
export async function setAutoApprove(prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, { autoApprove: form.get("on") === "true" });
}
