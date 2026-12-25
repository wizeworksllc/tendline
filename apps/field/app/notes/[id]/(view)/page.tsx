import { redirect } from "next/navigation";
import type { TeamNote } from "@tendline/contracts";
import { SidePanelAnswers, SidePanelBody } from "@tendline/ui/side-panel";
import { Addenda } from "@/components/note/addenda";
import { StateLabel } from "@/components/state-label";
import { noteAbout, noteState } from "@/components/team-notes";
import { ViewPanel } from "@/components/view-panel";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { answerWords } from "@/lib/note";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

/**
 * VISIT-20, VISIT-25, D-152: one submitted note in the side panel. It reads the same for everyone who works with the
 * individual, with its addenda; its writer adds one. A note not submitted yet opens to write.
 */
export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, { t, f, terms }] = await Promise.all([api(`/me/team-notes/${encodeURIComponent(id)}`), getWords()]);
  if (res.status === 404 || res.status === 403) redirect(`/notes/${id}/edit`);
  if (!res.ok) throw new Error(`GET /me/team-notes/:id failed with ${res.status}`);
  const n = (await res.json()) as TeamNote;
  const by = `${t.teamNotes.submitted(f.dayTime(n.submittedAt, n.today))}, ${t.teamNotes.writtenBy(n.staff.name)}`;
  return (
    <ViewPanel path={`/notes/${id}`} back="/notes" title={noteAbout(n)} badge={<StateLabel {...noteState(n.status, { t, terms })} />} sub={[n.service, n.visitId ? f.label(f.dayTime(n.start, n.today)) : null, by].filter(Boolean).join(" · ")}>
      <SidePanelBody>
        <SidePanelAnswers empty={t.note.noAnswer} rows={n.fields.map((x) => ({ label: x.label, text: answerWords(n.answers[x.key], t.note) }))} />
        <Addenda key={n.noteId} noteId={n.noteId} initial={n.addenda} canAdd={n.mine} today={n.today} />
      </SidePanelBody>
    </ViewPanel>
  );
}
