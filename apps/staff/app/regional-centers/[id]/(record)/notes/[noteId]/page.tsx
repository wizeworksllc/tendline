import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { TeamNote } from "@tendline/contracts";
import { NoteRead } from "@/components/note-read";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { centerTab } from "../../../../centers";
import { getCenterPage } from "../../../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.note.title };
}

/** VISIT-20, VISIT-25: one submitted note about one of this center's individuals, read only, with its addenda. */
export default async function CenterNotePage({ params }: { params: Promise<{ id: string; noteId: string }> }) {
  const { id, noteId } = await params;
  const [center, res] = await Promise.all([getCenterPage(id), api(`/me/team-notes/${encodeURIComponent(noteId)}`)]);
  if (!center || res.status === 404 || res.status === 403) notFound();
  if (!res.ok) throw new Error(`GET /me/team-notes/:id failed with ${res.status}`);
  const n = (await res.json()) as TeamNote;
  const back = centerTab(id, "notes");
  return <NoteRead n={n} about path={`${back}/${noteId}`} back={back} />;
}
