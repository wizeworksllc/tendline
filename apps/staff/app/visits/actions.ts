"use server";

import { redirect } from "next/navigation";
import type { MissedInput, VisitDetail, VisitInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { acknowledged, submit } from "@/lib/submit";

const BASE = "/visits";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** VISIT-01: book a visit, then show its day. */
export async function createVisit(prev: FormState, form: FormData): Promise<FormState> {
  const body: VisitInput = {
    clientId: text(form, "clientId"),
    authorizationId: text(form, "authorizationId"),
    staffId: text(form, "staffId"),
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    location: text(form, "location") as VisitInput["location"],
    facilityId: text(form, "facilityId") || null,
    acknowledge: acknowledged(form),
  };
  const { state, res } = await submit(prev, form, { path: BASE, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  const made = (await res.json()) as VisitDetail;
  redirect(`${BASE}/${made.id}`);
}

/** Move a visit that has not started: another day, time, person or place. */
export async function moveVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: VisitInput = {
    staffId: text(form, "staffId"),
    day: text(form, "day"),
    start: text(form, "start"),
    end: text(form, "end"),
    location: text(form, "location") as VisitInput["location"],
    facilityId: text(form, "facilityId") || null,
    acknowledge: acknowledged(form),
  };
  return (await submit(prev, form, { path: `${BASE}/${id}`, method: "PATCH", body, refresh: BASE })).state;
}

/** Cancel a visit that has not started. The reason stays on the record. */
export async function cancelVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: VisitInput = { status: "cancelled", cancelReason: text(form, "cancelReason") };
  return (await submit(prev, form, { path: `${BASE}/${id}`, method: "PATCH", body, refresh: BASE })).state;
}

/** VISIT-01 (D-55): a visit that was due and did not happen, with the reason. Nothing bills or pays. */
export async function markMissed(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: MissedInput = { reason: text(form, "reason") as MissedInput["reason"], note: text(form, "note") || null };
  return (await submit(prev, form, { path: `${BASE}/${id}/missed`, method: "POST", body, refresh: BASE })).state;
}
