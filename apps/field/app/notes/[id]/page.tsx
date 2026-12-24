import { notFound, redirect } from "next/navigation";
import type { IndividualNoteDraft, TeamNote } from "@tendline/contracts";
import { Addenda } from "@/components/note/addenda";
import { ReadOnlyNote } from "@/components/read-only-note";
import { RecordColumns, RecordHeader, RecordPage } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { noteAbout, noteState } from "@/components/team-notes";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { DraftForm } from "../draft-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

/** The reader's draft of a note with no visit, or null. A visit's draft opens on the visit. */
async function ownDraft(id: string): Promise<IndividualNoteDraft | null> {
  const res = await api(`/notes/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw new Error(`GET /notes/:id failed with ${res.status}`);
  return (await res.json()) as IndividualNoteDraft;
}

/**
 * VISIT-20, VISIT-24, VISIT-25: one note. A submitted one reads the same for
 * everyone who works with the individual, with its addenda; its writer adds one.
 * A draft of the reader's with no visit opens to write. D-131: a record's frame,
 * the note in the main column and its addenda beside it.
 */
export default async function NotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const { t, f, terms } = await getWords();
  // Back to the list the person came from. Only paths in this app.
  const back = from?.startsWith("/") && !from.startsWith("//") ? from : "/notes";
  const frame = (title: string, header: React.ReactNode, body: React.ReactNode) => (
    <RecordPage titleId="note-title" crumbs={[{ label: t.notes.title, href: "/notes" }, { label: title }]} back={{ href: back, label: t.teamNotes.title }}>
      {header}
      {body}
    </RecordPage>
  );

  const res = await api(`/me/team-notes/${encodeURIComponent(id)}`);
  if (res.ok) {
    const n = (await res.json()) as TeamNote;
    const about = noteAbout(n);
    const by = `${t.teamNotes.submitted(f.dayTime(n.submittedAt, n.today))}, ${t.teamNotes.writtenBy(n.staff.name)}`;
    const facts = [n.service, n.visitId ? f.label(f.dayTime(n.start, n.today)) : null, by].filter(Boolean).join(" · ");
    return frame(
      about,
      <RecordHeader
        titleId="note-title"
        title={about}
        badge={<StateLabel {...noteState(n.status, { t, terms })} />}
        facts={facts}
      />,
      <RecordColumns
        main={<ReadOnlyNote fields={n.fields} answers={n.answers} />}
        side={(n.mine || n.addenda.length > 0) && <Addenda noteId={n.noteId} initial={n.addenda} canAdd={n.mine} today={n.today} />}
      />,
    );
  }
  if (res.status !== 404 && res.status !== 403) throw new Error(`GET /me/team-notes/:id failed with ${res.status}`);

  const draft = await ownDraft(id);
  if (!draft) notFound();
  if (draft.visitId) redirect(`/visits/${draft.visitId}/note`);
  const today = await readerToday();
  const about = clientName(draft.client);
  return frame(
    about,
    <RecordHeader titleId="note-title" title={about} badge={<StateLabel text={t.notes.draft} tone="muted" />} facts={[draft.template.name, t.notes.noVisit].join(" · ")} />,
    <DraftForm key={draft.id} initial={draft} today={today} />,
  );
}
