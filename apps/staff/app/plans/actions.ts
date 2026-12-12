"use server";

import { redirect } from "next/navigation";
import type {
  PlanCreateInput,
  PlanDetail,
  PlanRow,
  PlanSectionInput,
  PlanSectionKind,
  PlanReviewAnswerInput,
  PlanReviewAskInput,
  PlanSendInput,
  PlanSignersInput,
  PlanSignInput,
  PlanStep,
} from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/plans";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const all = (form: FormData, key: string) => form.getAll(key).map((v) => String(v));

/** CLIENT-02: start a plan from the agency's template, then open it. */
export async function createPlan(prev: FormState, form: FormData): Promise<FormState> {
  const body: PlanCreateInput = { clientId: text(form, "clientId"), type: text(form, "type") as PlanCreateInput["type"] };
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${((await res.json()) as PlanDetail).id}`);
}

/** One section's words, read from the editor's repeated fields in their order on screen. */
export async function saveSection(id: string, key: string, kind: PlanSectionKind, prev: FormState, form: FormData): Promise<FormState> {
  const value: PlanSectionInput["value"] =
    kind === "text"
      ? text(form, "text")
      : kind === "list"
        ? all(form, "item")
        : kind === "steps"
          ? all(form, "title").map((title, i): PlanStep => ({ title, do: all(form, "do")[i] ?? "", say: all(form, "say")[i] ?? "" }))
          : all(form, "label").map((label, i): PlanRow => ({ label, detail: all(form, "detail")[i] ?? "" }));
  const body: PlanSectionInput = { key, value };
  return (await submit(prev, form, { path: `${BASE}/${id}`, method: "PATCH", body, refresh: BASE })).state;
}

/** Who signs, in order. */
export async function saveSigners(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const roles = all(form, "role");
  const names = all(form, "name");
  const staffIds = all(form, "staffId");
  const contactIds = all(form, "contactId");
  const body: PlanSignersInput = {
    signers: roles.map((role, i) => ({
      role: role as PlanSignersInput["signers"][number]["role"],
      name: names[i] ?? "",
      ...(staffIds[i] ? { staffId: staffIds[i] } : {}),
      ...(contactIds[i] ? { contactId: contactIds[i] } : {}),
    })),
  };
  return (await submit(prev, form, { path: `${BASE}/${id}/signers`, method: "PUT", body, refresh: BASE })).state;
}

export async function sendPlan(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: PlanSendInput = { signBy: text(form, "signBy") || null };
  return (await submit(prev, form, { path: `${BASE}/${id}/send`, method: "POST", body, refresh: BASE })).state;
}

export async function takeBackPlan(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${id}/draft`, method: "POST", body: {}, refresh: BASE })).state;
}

export async function recordSignature(id: string, signerId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: PlanSignInput = { method: text(form, "method") as PlanSignInput["method"], signedOn: text(form, "signedOn") };
  return (await submit(prev, form, { path: `${BASE}/${id}/signers/${signerId}/sign`, method: "POST", body, refresh: BASE })).state;
}

/** CLIENT-02: ask a co-worker to review the draft. */
export async function askReview(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: PlanReviewAskInput = { reviewerId: text(form, "reviewerId") };
  return (await submit(prev, form, { path: `${BASE}/${id}/review`, method: "POST", body, refresh: BASE })).state;
}

/** CLIENT-02: the reviewer passes the draft, or sends it back with a note. */
export async function answerReview(id: string, reviewed: boolean, prev: FormState, form: FormData): Promise<FormState> {
  const note = text(form, "note");
  const body: PlanReviewAnswerInput = { reviewed, ...(note ? { note } : {}) };
  return (await submit(prev, form, { path: `${BASE}/${id}/review/answer`, method: "POST", body, refresh: BASE })).state;
}

/** CLIENT-02, PORTAL-03: a portal signer's change request is answered. */
export async function answerChange(id: string, requestId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${id}/change-requests/${requestId}/answer`, method: "POST", body: {}, refresh: BASE })).state;
}

/** CLIENT-02: take the review request off the draft. */
export async function removeReview(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `${BASE}/${id}/review`, method: "DELETE", refresh: BASE })).state;
}

/** Start a review of a final plan: a new draft version, then open it. */
export async function revisePlan(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const { state, res } = await submit(prev, form, { path: `${BASE}/${id}/revise`, method: "POST", body: {}, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${((await res.json()) as PlanDetail).id}`);
}
