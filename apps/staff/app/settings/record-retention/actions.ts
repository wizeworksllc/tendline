"use server";

import type { RetentionRules } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const REFRESH = "/settings/record-retention";

/** Q-14: how long records are kept after discharge, and a minor's until what age. */
export async function updateRetention(prev: FormState, form: FormData): Promise<FormState> {
  const body: Partial<RetentionRules> = {};
  for (const key of ["years", "minorAge"] as const) {
    const typed = String(form.get(key) ?? "").trim();
    if (!/^\d{1,2}$/.test(typed)) return refused(prev, form, staffWords(await staffLang()).settings.retention.rulesError);
    body[key] = Number(typed);
  }
  return (await submit(prev, form, { path: "/settings/retention", method: "PATCH", body, refresh: REFRESH })).state;
}

/** Q-14: keep a discharged client's records past their date. */
export async function holdRecords(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  const reason = String(form.get("reason") ?? "").trim();
  if (!reason) return refused(prev, form, staffWords(await staffLang()).settings.retention.sayWhy);
  return (await submit(prev, form, { path: `/settings/retention/holds/${clientId}`, method: "PUT", body: { reason }, refresh: REFRESH })).state;
}

/** Q-14: take the hold off, so the records follow the agency's rules again. */
export async function releaseHold(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/settings/retention/holds/${clientId}`, method: "DELETE", refresh: REFRESH })).state;
}
