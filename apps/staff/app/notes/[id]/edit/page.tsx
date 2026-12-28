import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getVisitNote } from "@/app/visits/data";
import { NoteForm } from "@/components/notes/note-form";
import { startOfDraft, startOfVisit } from "@/components/notes/start";
import { PageModal } from "@/components/page-modal";
import { getWords } from "@/lib/lang";
import { getOwnNote } from "../../data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clinicalNotes.form.editTitle };
}

/** VISIT-24, VISIT-36: the writer finishes their own draft. A visit's note is saved with its visit. A submitted one only opens to read. */
export default async function FinishNotePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { t }] = await Promise.all([params, getWords()]);
  const draft = await getOwnNote(id);
  if (!draft) notFound();
  if (draft.lock) redirect(`/notes/${id}`);
  const visit = draft.visitId ? await getVisitNote(draft.visitId) : null;
  const start = draft.visitId ? visit && startOfVisit(visit) : startOfDraft(draft);
  if (!start) redirect(`/notes/${id}`);
  const w = t.clinicalNotes.form;
  return (
    <PageModal back="/notes" title={w.editTitle} sub={w.lede}>
      <NoteForm start={start} />
    </PageModal>
  );
}
