"use server";

import type { ApiError, IndividualNoteDraft, NoteAddendum, NoteAnswers, MyNotes, MyNoteSearch } from "@tendline/contracts";
import { api } from "@/lib/api";
import type { NoteResult } from "@/lib/note";

export type DraftResult = NoteResult<IndividualNoteDraft>;

async function send(path: string, init: RequestInit): Promise<DraftResult> {
  const res = await api(path, init);
  if (res.status === 400 || res.status === 403) return { page: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`${init.method} ${path.replace(/[0-9a-f-]{36}/g, ":id")} failed with ${res.status}`);
  return { page: (await res.json()) as IndividualNoteDraft, error: null };
}

/** VISIT-24: the first save of a note with no visit. */
export async function createNote(clientId: string, templateId: string, answers: NoteAnswers): Promise<DraftResult> {
  return send(`/me/clients/${clientId}/notes`, { method: "POST", body: JSON.stringify({ templateId, answers }) });
}

/** VISIT-24: save the draft as it stands. */
export async function saveDraft(noteId: string, answers: NoteAnswers): Promise<DraftResult> {
  return send(`/notes/${noteId}`, { method: "PUT", body: JSON.stringify({ answers }) });
}

/** VISIT-24: save the last changes, then submit the note. It never changes after. */
export async function submitDraft(noteId: string, answers: NoteAnswers): Promise<DraftResult> {
  const saved = await saveDraft(noteId, answers);
  if (saved.error) return saved;
  return send(`/notes/${noteId}/submit`, { method: "POST" });
}

export type AddendaResult = { addenda: NoteAddendum[]; error: null } | { addenda: null; error: string };

/** VISIT-25: add an addendum under a submitted note. */
export async function addAddendum(noteId: string, body: string): Promise<AddendaResult> {
  const res = await api(`/notes/${noteId}/addenda`, { method: "POST", body: JSON.stringify({ body }) });
  if (res.status === 400 || res.status === 403) return { addenda: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`POST /notes/:id/addenda failed with ${res.status}`);
  return { addenda: (await res.json()) as NoteAddendum[], error: null };
}

/** VISIT-24, D-139: the person's own notes by the words typed. They go in the body, never an address or a log. */
export async function findMyNotes(input: MyNoteSearch): Promise<MyNotes> {
  const res = await api("/me/notes/search", { method: "POST", body: JSON.stringify(input) });
  if (!res.ok) throw new Error(`POST /me/notes/search failed with ${res.status}`);
  return (await res.json()) as MyNotes;
}
