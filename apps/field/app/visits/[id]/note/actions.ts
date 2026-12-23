"use server";

import type { ApiError, Impact, ImpactLine, IndividualNotePage, NoteAnswers, ServiceLogDetails, ServiceLogLocationInput, VisitDetail } from "@tendline/contracts";
import { api } from "@/lib/api";

export type NoteResult = { page: IndividualNotePage; error: null } | { page: null; error: string };

async function send(path: string, init: RequestInit): Promise<NoteResult> {
  const res = await api(path, init);
  if (res.status === 400) return { page: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`${init.method} ${path} failed with ${res.status}`);
  return { page: (await res.json()) as IndividualNotePage, error: null };
}

/** VISIT-07: save the draft as it stands. */
export async function saveNote(visitId: string, answers: NoteAnswers): Promise<NoteResult> {
  return send(`/visits/${visitId}/note`, { method: "PUT", body: JSON.stringify({ answers }) });
}

/** VISIT-09, D-128: save the last changes, then submit the note. The visit does not change. */
export async function submitNote(visitId: string, answers: NoteAnswers): Promise<NoteResult> {
  const saved = await saveNote(visitId, answers);
  if (saved.error) return saved;
  return send(`/visits/${visitId}/note/submit`, { method: "POST" });
}

export type ImpactResult = { lines: ImpactLine[]; error: null } | { lines: null; error: string };

/** D-128: what submitting the visit's service log will change, worked out by the API, for the confirm dialog. */
export async function submitImpact(visitId: string): Promise<ImpactResult> {
  const res = await api(`/visits/${visitId}/submit/impact`);
  if (res.status === 400) return { lines: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`GET /visits/:id/submit/impact failed with ${res.status}`);
  return { lines: ((await res.json()) as Impact).lines, error: null };
}

export type SubmitResult = { visit: VisitDetail; error: null } | { visit: null; error: string };

/** VISIT-26: where the service took place, on the visit's service log. */
export async function saveLocation(visitId: string, input: ServiceLogLocationInput): Promise<SubmitResult> {
  const res = await api(`/visits/${visitId}/service-log/location`, { method: "PUT", body: JSON.stringify(input) });
  if (res.status === 400) return { visit: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`PUT /visits/:id/service-log/location failed with ${res.status}`);
  return { visit: (await res.json()) as VisitDetail, error: null };
}

/** VISIT-27: the consultant's words on the visit's service log, both as they stand. */
export async function saveDetails(visitId: string, input: ServiceLogDetails): Promise<SubmitResult> {
  const res = await api(`/visits/${visitId}/service-log/details`, { method: "PUT", body: JSON.stringify(input) });
  if (res.status === 400) return { visit: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`PUT /visits/:id/service-log/details failed with ${res.status}`);
  return { visit: (await res.json()) as VisitDetail, error: null };
}

/** D-128: submit the visit's service log. It goes to review, or approves itself (APPR-01). */
export async function submitVisit(visitId: string): Promise<SubmitResult> {
  const res = await api(`/visits/${visitId}/submit`, { method: "POST" });
  if (res.status === 400) return { visit: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST /visits/:id/submit failed with ${res.status}`);
  return { visit: (await res.json()) as VisitDetail, error: null };
}
