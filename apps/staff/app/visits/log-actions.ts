"use server";

import { LANG_HEADER, type ApiError, type ApprovalInput, type ClientPlaceInput, type Impact, type ImpactLine, type NoteCheck, type ServiceLogPeople, type ServiceLogPerson } from "@tendline/contracts";
import { api } from "@/lib/api";
import { changed } from "@/lib/changed";
import { getWords } from "@/lib/lang";
import type { FormState } from "@/lib/form-state";
import { fieldRefused, submit } from "@/lib/submit";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** D-154: the individuals with a service log, by name or UCI. The words go in the request body, never a URL. */
export async function findServiceLogPeople(q: string): Promise<ServiceLogPerson[]> {
  const res = await api("/approvals/search", { method: "POST", body: JSON.stringify({ q }) });
  if (!res.ok) throw new Error(`POST /approvals/search failed with ${res.status}`);
  return ((await res.json()) as ServiceLogPeople).people;
}

/** APPR-02: approve a visit waiting for review. */
export async function approveVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = {};
  return (await submit(prev, form, { path: `/visits/${id}/approve`, method: "POST", body, refresh: "/" })).state;
}

/** APPR-03: send a visit back to its consultant with what to fix. */
export async function sendBackVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = { comment: text(form, "comment") };
  // The consultant needs to know what to fix: an empty comment is the field's own error.
  if (!body.comment) return fieldRefused(prev, form, { comment: (await getWords()).t.visits.approvals.commentNeeded });
  return (await submit(prev, form, { path: `/visits/${id}/send-back`, method: "POST", body, refresh: "/" })).state;
}

/** APPR-04: take back an automatic approval and put the visit in the review queue. */
export async function reopenVisit(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ApprovalInput = { comment: text(form, "comment") };
  if (!body.comment) return fieldRefused(prev, form, { comment: (await getWords()).t.visits.approvals.reasonNeeded });
  return (await submit(prev, form, { path: `/visits/${id}/reopen`, method: "POST", body, refresh: "/" })).state;
}

/** VISIT-03, APPR-02: where this visit was checked in becomes one of the client's community places. */
export async function savePlace(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: ClientPlaceInput = { name: text(form, "name") };
  return (await submit(prev, form, { path: `/visits/${id}/save-place`, method: "POST", body, refresh: "/" })).state;
}

/** CLIENT-08 (AI pack): the note's documentation gaps, or null when the check did not work. */
export async function checkNote(id: string): Promise<NoteCheck | null> {
  const { lang } = await getWords();
  const res = await api(`/visits/${id}/note/check`, { method: "POST", headers: { [LANG_HEADER]: lang } });
  return res.ok ? ((await res.json()) as NoteCheck) : null;
}

/** D-170: what submitting a typed visit's log changes, worked out by the API, for the question before it. */
export async function submitLogImpact(id: string): Promise<{ lines: ImpactLine[]; error: null } | { lines: null; error: string }> {
  const res = await api(`/visits/${encodeURIComponent(id)}/submit/impact`);
  if (res.status === 400) return { lines: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`GET /visits/:id/submit/impact failed with ${res.status}`);
  return { lines: ((await res.json()) as Impact).lines, error: null };
}

/** D-170: the office submits the log of a visit whose times were typed. It goes to review. Null once it is sent, or why not. */
export async function submitLog(id: string): Promise<string | null> {
  const res = await api(`/visits/${encodeURIComponent(id)}/submit`, { method: "POST" });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`POST /visits/:id/submit failed with ${res.status}`);
  await changed("/", "layout");
  return null;
}
