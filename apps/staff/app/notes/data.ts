import { cache } from "react";
import type { IndividualNoteDraft, NoteOptions, OfficeNoteQuery, OfficeNotes, TeamNote } from "@tendline/contracts";
import { api } from "@/lib/api";

/** VISIT-36: every submitted note the reader may read, and their own drafts. The API audits the read. */
export async function listNotes(f: OfficeNoteQuery): Promise<OfficeNotes> {
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/notes?${params}`);
  if (!res.ok) throw new Error(`GET /notes failed with ${res.status}`);
  return (await res.json()) as OfficeNotes;
}

async function one<T>(path: string, name: string): Promise<T | null> {
  const res = await api(path);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET ${name} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** One submitted note, or null when the reader may not open it. */
export const getNote = cache((id: string) => one<TeamNote>(`/me/team-notes/${encodeURIComponent(id)}`, "/me/team-notes/:id"));
/** A note the reader wrote, as they work on it. */
export const getOwnNote = cache((id: string) => one<IndividualNoteDraft>(`/notes/${encodeURIComponent(id)}`, "/notes/:id"));
/** Whom the reader may write about, and on which templates. Null for a role that writes no notes. */
export const noteOptions = cache(() => one<NoteOptions>("/me/notes/options", "/me/notes/options"));
