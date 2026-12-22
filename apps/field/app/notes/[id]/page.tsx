import { notFound, redirect } from "next/navigation";
import type { IndividualNoteDraft, TeamNote } from "@tendline/contracts";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { Addenda } from "@/components/note/addenda";
import { ReadOnlyNote } from "@/components/read-only-note";
import { StateLabel } from "@/components/state-label";
import { noteAbout, noteState } from "@/components/team-notes";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { DraftForm } from "../draft-form";
import { NoteHeading } from "../note-heading";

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
 * A draft of the reader's with no visit opens to write.
 */
export default async function NotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const { t, f, terms } = await getWords();
  // Back to the list the person came from. Only paths in this app.
  const back = from?.startsWith("/") && !from.startsWith("//") ? from : "/notes";
  const bar = <AppBar start={<BackLink href={back} label={t.teamNotes.back} />} title={t.note.title} />;

  const res = await api(`/me/team-notes/${encodeURIComponent(id)}`);
  if (res.ok) {
    const n = (await res.json()) as TeamNote;
    return (
      <>
        {bar}
        <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:max-w-4xl lg:pb-12`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xl font-semibold">{noteAbout(n)}</span>
              <span>{n.service}</span>
              {n.visitId && <span className="text-sm text-secondary">{f.label(f.dayTime(n.start, n.today))}</span>}
              <span className="text-sm text-secondary">{`${t.teamNotes.submitted(f.dayTime(n.submittedAt, n.today))}, ${t.teamNotes.writtenBy(n.staff.name)}`}</span>
            </div>
            <StateLabel {...noteState(n.status, { t, terms })} />
          </div>
          <ReadOnlyNote fields={n.fields} answers={n.answers} />
          <Addenda noteId={n.noteId} initial={n.addenda} canAdd={n.mine} today={n.today} />
        </main>
      </>
    );
  }
  if (res.status !== 404 && res.status !== 403) throw new Error(`GET /me/team-notes/:id failed with ${res.status}`);

  const draft = await ownDraft(id);
  if (!draft) notFound();
  if (draft.visitId) redirect(`/visits/${draft.visitId}/note`);
  const today = await readerToday();
  return (
    <>
      {bar}
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:max-w-4xl lg:pb-12`}>
        <NoteHeading draft={draft} />
        <DraftForm key={draft.id} initial={draft} today={today} />
      </main>
    </>
  );
}
