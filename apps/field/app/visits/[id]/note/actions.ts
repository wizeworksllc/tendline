"use server";

import type { ApiError, Impact, ImpactLine, NoteAnswers, SessionNotePage } from "@tendline/contracts";
import { api } from "@/lib/api";

export type NoteResult = { page: SessionNotePage; error: null } | { page: null; error: string };

async function send(path: string, init: RequestInit): Promise<NoteResult> {
  const res = await api(path, init);
  if (res.status === 400) return { page: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`${init.method} ${path} failed with ${res.status}`);
  return { page: (await res.json()) as SessionNotePage, error: null };
}

/** VISIT-07: save the draft as it stands. */
export async function saveNote(visitId: string, answers: NoteAnswers): Promise<NoteResult> {
  return send(`/visits/${visitId}/note`, { method: "PUT", body: JSON.stringify({ answers }) });
}

/** VISIT-09: save the last changes, then sign and submit. */
export async function signNote(visitId: string, answers: NoteAnswers): Promise<NoteResult> {
  const saved = await saveNote(visitId, answers);
  if (saved.error) return saved;
  return send(`/visits/${visitId}/note/sign`, { method: "POST" });
}

export type ImpactResult = { lines: ImpactLine[]; error: null } | { lines: null; error: string };

/** VISIT-09: what signing will change, worked out by the API, for the confirm dialog. */
export async function noteImpact(visitId: string): Promise<ImpactResult> {
  const res = await api(`/visits/${visitId}/note/impact`);
  if (res.status === 400) return { lines: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`GET /visits/:id/note/impact failed with ${res.status}`);
  return { lines: ((await res.json()) as Impact).lines, error: null };
}
