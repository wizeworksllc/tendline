"use server";

import type { NumberRule } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const words = async () => staffWords(await staffLang()).settings.verification;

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
  if (!body) return refused(prev, form, (await words()).limitsError);
  return send(prev, form, body);
}

/**
 * APPR-01: how many of an individual's first visits a supervisor checks, and
 * DASH-03: how many hours after check-out a visit not submitted is overdue (D-42, D-128).
 */
export async function updateReviews(prev: FormState, form: FormData): Promise<FormState> {
  const w = await words();
  const first = numbers(form, ["reviewFirstVisits"]);
  if (!first) return refused(prev, form, w.firstVisitsError);
  const hours = numbers(form, ["submitOverdueHours"]);
  if (!hours) return refused(prev, form, w.hoursError);
  return send(prev, form, { ...first, ...hours });
}

/** APPR-01: whether a visit that passes every check is approved on its own. */
export async function setAutoApprove(prev: FormState, form: FormData): Promise<FormState> {
  return send(prev, form, { autoApprove: form.get("on") === "true" });
}
