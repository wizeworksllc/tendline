import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { TeamNote } from "@tendline/contracts";
import { NoteRead } from "@/components/note-read";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.visits.note.title };
}

/** VISIT-20, VISIT-25: one submitted note about the individual, read only, with its addenda. */
export default async function ClientNotePage({ params }: { params: Promise<{ id: string; noteId: string }> }) {
  const { id, noteId } = await params;
  const res = await api(`/me/team-notes/${encodeURIComponent(noteId)}`);
  if (res.status === 404 || res.status === 403) notFound();
  if (!res.ok) throw new Error(`GET /me/team-notes/:id failed with ${res.status}`);
  const n = (await res.json()) as TeamNote;
  if (n.client && n.client.id !== id) notFound();
  const { t } = await getWords();
  return <NoteRead n={n} back={{ href: `/individuals/${id}/notes`, label: t.clients.notes.back }} />;
}
