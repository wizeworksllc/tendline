import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DraftRead, NoteRead } from "@/components/note-read";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getNote, getOwnNote } from "../data";

// The tab title stays generic: the individual's name is PHI and browser history keeps titles.
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.note.title };
}

/** VISIT-36 (D-169): one clinical note, read only. The reader's own draft shows too, with the way to finish it. */
export default async function ClinicalNotePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, can] = await Promise.all([params, rights()]);
  if (!can.see.notes) notFound();
  const path = `/notes/${id}`;
  const n = await getNote(id);
  if (n) return <NoteRead n={n} path={path} back="/notes" />;
  const draft = await getOwnNote(id);
  if (!draft?.note) notFound();
  return <DraftRead d={draft} path={path} back="/notes" />;
}
