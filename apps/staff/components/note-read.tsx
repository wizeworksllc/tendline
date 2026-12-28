import type { ReactNode } from "react";
import Link from "next/link";
import type { IndividualNoteDraft, NoteAnswers, NoteField, TeamNote, VisitDetail } from "@tendline/contracts";
import { SidePanelAnswers, SidePanelBody, SidePanelFoot, SidePanelRows, SidePanelSection } from "@tendline/ui/side-panel";
import { AddendaList } from "@/components/addenda-list";
import { NoteState } from "@/components/notes/note-state";
import { ViewPanel } from "@/components/view-panel";
import { getVisit, getVisitGoals } from "@/app/visits/data";
import { answerText } from "@/app/visits/individual-note";
import { NoteGaps } from "@/app/visits/note-gaps";
import { getAiAvailable } from "@/lib/api";
import { goalValue } from "@/lib/goals";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { lasted } from "@/lib/visits";

/** The visit a note is from, for a reader who may open it. */
async function visitOf(id: string | null): Promise<VisitDetail | null> {
  return id && (await rights()).see.visits ? getVisit(id) : null;
}

/** What is written on a note: its template in two quiet lines (as on a service log, D-163), the answers, then the goal data and behavior counts of its visit. */
async function NoteBody({ template, fields, answers, visit, children }: { template: { name: string; version: number }; fields: NoteField[]; answers: NoteAnswers; visit: VisitDetail | null; children?: ReactNode }) {
  const [{ t, terms }, taken] = await Promise.all([getWords(), visit ? getVisitGoals(visit.id) : null]);
  const w = t.clinicalNotes;
  const r = t.visits.record;
  const counts = [
    ...(taken?.items ?? []).map((g) => ({ label: g.goal.name, value: g.value === null ? "–" : goalValue(g.value, g.goal.method, terms) })),
    ...(visit?.behaviors ?? []).map((b) => ({ label: b.behavior, value: b.count === 0 && b.seconds === 0 ? r.noneCounted : `${r.times(b.count)}${b.seconds > 0 ? r.lastedInAll(lasted(b.seconds)) : ""}` })),
  ];
  return (
    <>
      <p className="text-sm text-secondary">
        <span className="block">{w.template}</span>
        <span className="block">{w.version(template.name, template.version)}</span>
      </p>
      <SidePanelAnswers empty={t.visits.note.noAnswer} rows={fields.map((x) => ({ label: x.label, text: answerText(answers[x.key], t.common, x.kind) }))} />
      {children}
      {counts.length > 0 && (
        <SidePanelSection title={w.goals}>
          <SidePanelRows rows={counts} />
        </SidePanelSection>
      )}
    </>
  );
}

async function FromVisit({ visitId, day }: { visitId: string | null; day: string }) {
  const { t, f } = await getWords();
  const w = t.clinicalNotes;
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-secondary">
      {visitId ? w.fromVisit(f.label(f.shortDay(day))) : w.noVisit}
      {visitId && <Link href={`/visits/${visitId}`} scroll={false} className="link link-primary font-semibold">{w.openVisit}</Link>}
    </p>
  );
}

/**
 * VISIT-20, VISIT-25, VISIT-36 (D-152, D-169): one submitted note in the side panel, read only, with its addenda and
 * the goals and behaviors counted in its visit. Opened from Clinical notes, an individual's notes and a place's.
 * It is submitted, never approved: that is the visit's service log.
 */
export async function NoteRead({ n, path, back }: { n: TeamNote; path: string; back: string }) {
  const [{ t, f }, visit, ai] = await Promise.all([getWords(), visitOf(n.visitId), n.visitId ? getAiAvailable() : false]);
  const w = t.clinicalNotes;
  const all = n.client && `/individuals/${n.client.id}/notes`;
  return (
    <ViewPanel
      path={path}
      back={back}
      title={n.client ? `${n.client.firstName} ${n.client.lastName}` : n.initials}
      badge={<NoteState state="submitted" />}
      sub={w.sub(f.dateShort(n.start.day), n.staff.name)}
    >
      <SidePanelBody>
        <NoteBody template={n.template} fields={n.fields} answers={n.answers} visit={visit}>
          {/* CLIENT-08: while the visit waits for review, the note can be checked for gaps. */}
          {ai && visit?.status === "submitted" && <NoteGaps id={visit.id} fields={n.fields.map(({ key, label }) => ({ key, label }))} />}
        </NoteBody>
        {n.addenda.length > 0 ? (
          <AddendaList addenda={n.addenda} />
        ) : (
          <SidePanelSection title={w.addenda}>
            <p className="text-secondary">{w.noAddenda}</p>
          </SidePanelSection>
        )}
        {/* Someone shown by initials: their visit does not open either. */}
        {n.client && <FromVisit visitId={visit && n.visitId} day={n.start.day} />}
      </SidePanelBody>
      {all && all !== back && n.about > 0 && <SidePanelFoot start={<Link href={all} className="btn">{w.seeAll(n.about, n.client!.firstName)}</Link>} />}
    </ViewPanel>
  );
}

/** VISIT-24: the reader's own draft, as it stands, with the way to finish it. */
export async function DraftRead({ d, path, back }: { d: IndividualNoteDraft; path: string; back: string }) {
  const [{ t, f }, visit, me] = await Promise.all([getWords(), visitOf(d.visitId), currentUser()]);
  const w = t.clinicalNotes;
  const day = visit?.scheduledStart.day ?? d.note!.savedAt.day;
  return (
    <ViewPanel path={path} back={back} title={`${d.client.firstName} ${d.client.lastName}`} badge={<NoteState state="draft" />} sub={w.sub(f.dateShort(day), me?.name ?? "")}>
      <SidePanelBody>
        <NoteBody template={d.template} fields={d.template.fields} answers={d.note!.answers} visit={visit} />
        <FromVisit visitId={visit && d.visitId} day={day} />
      </SidePanelBody>
      {visit?.status !== "cancelled" && (
        <SidePanelFoot>
          <Link href={`${path}/edit`} scroll={false} className="btn btn-primary">{w.finish}</Link>
        </SidePanelFoot>
      )}
    </ViewPanel>
  );
}
