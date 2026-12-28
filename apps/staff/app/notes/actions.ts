"use server";

import type { ApiError, IndividualNoteDraft, IndividualNotePage, NoteAnswers, OfficeNoteSearch, OfficeNotes } from "@tendline/contracts";
import { api } from "@/lib/api";
import { changed } from "@/lib/changed";
import type { NoteStart } from "@/components/notes/start";
import { startOfVisit, startOfDraft } from "@/components/notes/start";

/** VISIT-36: the notes that hold the words typed. They go in the request's body, never in an address. */
export async function findNotes(f: OfficeNoteSearch): Promise<OfficeNotes> {
  const res = await api("/notes/search", { method: "POST", body: JSON.stringify(f) });
  if (!res.ok) throw new Error(`POST /notes/search failed with ${res.status}`);
  return (await res.json()) as OfficeNotes;
}

/** The answer, or why the API said no. */
async function ask<T>(path: string, name: string, init: RequestInit = {}): Promise<{ body: T; error: null } | { body: null; error: string }> {
  const res = await api(path, init);
  if (res.status === 400 || res.status === 403) return { body: null, error: ((await res.json()) as ApiError).error.message };
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${name} failed with ${res.status}`);
  return { body: (await res.json()) as T, error: null };
}

/** VISIT-24, VISIT-07: the form for a new note: its template, and what its plan fields pick from. */
export async function startNote(client: string, template: string, visit: string): Promise<{ start: NoteStart | null; error: string | null }> {
  if (visit) {
    const { body, error } = await ask<IndividualNotePage>(`/visits/${encodeURIComponent(visit)}/note`, "/visits/:id/note");
    return { start: body && startOfVisit(body), error };
  }
  const { body, error } = await ask<IndividualNoteDraft>(`/me/clients/${encodeURIComponent(client)}/notes/new?${new URLSearchParams({ template })}`, "/me/clients/:id/notes/new");
  return { start: body && startOfDraft(body), error };
}

/**
 * Writes a note down, then sends it in when asked to, which locks it. `id`: the note already on file, if any, so a
 * second press after a refusal keeps to the same note.
 */
export async function saveNote(n: { id: string | null; client: string; visit: string | null; template: string; answers: NoteAnswers; submit: boolean }): Promise<{ id: string | null; error: string | null }> {
  const answers = n.answers;
  let id = n.id;
  if (n.visit) {
    const path = `/visits/${encodeURIComponent(n.visit)}/note`;
    const saved = await ask<IndividualNotePage>(path, "/visits/:id/note", { method: "PUT", body: JSON.stringify({ answers }) });
    if (saved.error !== null) return { id, error: saved.error };
    id = saved.body.note?.id ?? id;
    if (n.submit) {
      const sent = await ask(`${path}/submit`, "/visits/:id/note/submit", { method: "POST" });
      if (sent.error !== null) return { id, error: sent.error };
    }
  } else {
    const saved = id
      ? await ask<IndividualNoteDraft>(`/notes/${encodeURIComponent(id)}`, "/notes/:id", { method: "PUT", body: JSON.stringify({ answers }) })
      : await ask<IndividualNoteDraft>(`/me/clients/${encodeURIComponent(n.client)}/notes`, "/me/clients/:id/notes", { method: "POST", body: JSON.stringify({ templateId: n.template, answers }) });
    if (saved.error !== null) return { id, error: saved.error };
    id = saved.body.id;
    if (n.submit) {
      const sent = await ask(`/notes/${encodeURIComponent(id!)}/submit`, "/notes/:id/submit", { method: "POST" });
      if (sent.error !== null) return { id, error: sent.error };
    }
  }
  await changed("/", "layout");
  return { id, error: null };
}
