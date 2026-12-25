import { notFound, redirect } from "next/navigation";
import type { IndividualNoteDraft } from "@tendline/contracts";
import { RecordHeader, RecordPage } from "@/components/record-parts";
import { StateLabel } from "@/components/state-label";
import { api } from "@/lib/api";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { readerToday } from "@/lib/zone";
import { DraftForm } from "../../draft-form";

export async function generateMetadata() {
  return { title: (await getWords()).t.note.title };
}

/** VISIT-24, D-152: a draft with no visit, to go on writing. A note can be long, so it is a page of its own. A submitted note opens in the side panel; a visit's draft opens on the visit. */
export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, today, { t }] = await Promise.all([api(`/notes/${encodeURIComponent(id)}`), readerToday(), getWords()]);
  if (res.status === 404 || res.status === 403) notFound();
  if (!res.ok) throw new Error(`GET /notes/:id failed with ${res.status}`);
  const draft = (await res.json()) as IndividualNoteDraft;
  if (draft.visitId) redirect(`/visits/${draft.visitId}/note`);
  const about = clientName(draft.client);
  return (
    <RecordPage titleId="note-title" crumbs={[{ label: t.notes.title, href: "/notes" }, { label: about }]}>
      <RecordHeader titleId="note-title" title={about} badge={<StateLabel text={t.notes.draft} tone="muted" />} facts={[draft.template.name, t.notes.noVisit].join(" · ")} />
      <DraftForm key={draft.id} initial={draft} today={today} />
    </RecordPage>
  );
}
