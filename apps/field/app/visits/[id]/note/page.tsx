import { notFound } from "next/navigation";
import type { SessionNotePage } from "@tendline/contracts";
import { api, getAiAvailable } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { NoteForm } from "./note-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await api(`/visits/${id}/note`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET /visits/:id/note failed with ${res.status}`);
  const page = (await res.json()) as SessionNotePage;
  const [today, ai] = await Promise.all([readerToday(), page.lock ? false : getAiAvailable()]);
  // A new key after each server change resets the form to what was saved.
  return <NoteForm key={`${page.note?.version ?? 0}-${page.note?.signedAt?.time ?? ""}`} initial={page} today={today} ai={ai} />;
}
