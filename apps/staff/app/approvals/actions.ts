"use server";

import { redirect } from "next/navigation";
import { LANG_HEADER, type ApprovalInput, type ApprovalList, type ApprovalSearch, type ClientPlaceInput, type NoteCheck, type TypedServiceLogInput, type VisitDetail } from "@tendline/contracts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import type { FormState } from "@/lib/form-state";
import { fieldRefused, refused, submit } from "@/lib/submit";

const BASE = "/approvals";
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
/**
 * Where to go after a decision: the next log in the queue, so review keeps its
 * pace. A decision made on the visit record passes its own path, and stays there.
 */
const after = (next: string) => (next.startsWith("/") ? next : BASE);

/** D-139: every service log by name or UCI. The words go in the request body, never a URL. */
export async function findServiceLogs(f: ApprovalSearch): Promise<ApprovalList> {
  const res = await api("/approvals/search", { method: "POST", body: JSON.stringify(f) });
  if (!res.ok) throw new Error(`POST /approvals/search failed with ${res.status}`);
  return (await res.json()) as ApprovalList;
}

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
  // The consultant needs to know what to fix: an empty comment is the field's own error.
  if (!body.comment) return fieldRefused(prev, form, { comment: (await getWords()).t.visits.approvals.commentNeeded });
  const { state } = await submit(prev, form, { path: `/visits/${id}/send-back`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(after(next));
}

/** APPR-04: take back an automatic approval and put the visit in the review queue. */
export async function reopenVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = { comment: text(form, "comment") };
  if (!body.comment) return fieldRefused(prev, form, { comment: (await getWords()).t.visits.approvals.reasonNeeded });
  const { state } = await submit(prev, form, { path: `/visits/${id}/reopen`, method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${id}`);
}

/** VISIT-03, APPR-02: where this visit was checked in becomes one of the client's community places. */
export async function savePlace(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ClientPlaceInput = { name: text(form, "name") };
  return (await submit(prev, form, { path: `/visits/${id}/save-place`, method: "POST", body, refresh: BASE })).state;
}

/** CLIENT-08 (AI pack): the note's documentation gaps, or null when the check did not work. */
export async function checkNote(id: string): Promise<NoteCheck | null> {
  const { lang } = await getWords();
  const res = await api(`/visits/${id}/note/check`, { method: "POST", headers: { [LANG_HEADER]: lang } });
  return res.ok ? ((await res.json()) as NoteCheck) : null;
}

/** VISIT-30: a log with typed times, for a booked visit nobody checked into or one nobody booked. Then its page. */
export async function addServiceLog(prev: FormState, form: FormData): Promise<FormState> {
  let body: TypedServiceLogInput;
  try {
    body = JSON.parse(text(form, "log")) as TypedServiceLogInput;
  } catch (e) {
    if (e instanceof SyntaxError) return refused(prev, form, (await getWords()).t.settings.noteTemplates.unreadable);
    throw e;
  }
  const { state, res } = await submit(prev, form, { path: "/service-logs", method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${((await res.json()) as VisitDetail).id}`);
}
