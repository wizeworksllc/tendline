"use server";

import { redirect } from "next/navigation";
import type { ApprovalInput, ClientPlaceInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/approvals";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
/**
 * Where to go after a decision: the next visit in the queue, so review keeps its
 * pace. A decision made on the visit record passes its own path, and stays there.
 */
const after = (next: string) => (next.startsWith("/") ? next : next ? `${BASE}?${next}` : BASE);

/** APPR-02: approve a visit waiting for review. */
export async function approveVisit(id: string, next: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = {};
  const { state } = await submit(prev, form, { path: `/visits/${id}/approve`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(after(next));
}

/** APPR-03: send a visit back to its consultant with what to fix. */
export async function sendBackVisit(id: string, next: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = { comment: text(form, "comment") };
  const { state } = await submit(prev, form, { path: `/visits/${id}/send-back`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(after(next));
}

/** APPR-04: take back an automatic approval and put the visit in the review queue. */
export async function reopenVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = { comment: text(form, "comment") };
  const { state } = await submit(prev, form, { path: `/visits/${id}/reopen`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}?visit=${id}`);
}

/** VISIT-03, APPR-02: where this visit was checked in becomes one of the client's community places. */
export async function savePlace(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ClientPlaceInput = { name: text(form, "name") };
  return (await submit(prev, form, { path: `/visits/${id}/save-place`, method: "POST", body, refresh: BASE })).state;
}
