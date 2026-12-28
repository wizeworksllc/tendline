"use server";

import type { MissedInput, VisitChangeScope, VisitInput } from "@tendline/contracts";
import { readVisitAnswer, visitRequest, type VisitAnswer, type VisitSend } from "@tendline/ui/visit-form-payload";
import { api } from "@/lib/api";
import { changed } from "@/lib/changed";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/visits";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** VISIT-37 (D-170): what the visit form sends: a new visit, a weekly set of them, or changes to one. */
export async function saveVisit(what: VisitSend): Promise<VisitAnswer> {
  const { path, init } = visitRequest(what);
  const answer = await readVisitAnswer(await api(path, init), what);
  if (answer.ok) await changed(BASE, "layout");
  return answer;
}

/** The scope a cancel sent: this visit, or it and the later ones in its series (SCHED-01). */
const scopeOf = (form: FormData): VisitChangeScope | undefined => (form.get("scope") === "later" ? "later" : undefined);

/** Cancel a visit that has not started. The reason stays on the record. */
export async function cancelVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: VisitInput = { status: "cancelled", cancelReason: text(form, "cancelReason"), scope: scopeOf(form) };
  return (await submit(prev, form, { path: `${BASE}/${id}`, method: "PATCH", body, refresh: BASE })).state;
}

/** VISIT-01 (D-55): a visit that was due and did not happen, with the reason. Nothing bills or pays. */
export async function markMissed(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: MissedInput = { reason: text(form, "reason") as MissedInput["reason"], note: text(form, "note") || null };
  return (await submit(prev, form, { path: `${BASE}/${id}/missed`, method: "POST", body, refresh: BASE })).state;
}
