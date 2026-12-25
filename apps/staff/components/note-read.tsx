import Link from "next/link";
import type { TeamNote } from "@tendline/contracts";
import { SidePanelAnswers, SidePanelBody, SidePanelFoot } from "@tendline/ui/side-panel";
import { AddendaList } from "@/components/addenda-list";
import { StateLabel } from "@/components/state-label";
import { ViewPanel } from "@/components/view-panel";
import { getWords } from "@/lib/lang";
import { answerText } from "@/app/visits/individual-note";
import { TONE } from "@/app/individuals/[id]/visits-table";

/**
 * VISIT-20, VISIT-25, D-152: one submitted note in the side panel, read only, with its addenda. A visit's note links to
 * the visit. Opened from an individual's notes and from a facility's; `about` names the individual on a facility's.
 */
export async function NoteRead({ n, path, back, about = false }: { n: TeamNote; path: string; back: string; about?: boolean }) {
  const { t, terms, f } = await getWords();
  const w = t.clients.notes;
  const who = n.client ? `${n.client.firstName} ${n.client.lastName}` : n.initials;
  return (
    <ViewPanel
      path={path}
      back={back}
      title={about ? `${who} · ${n.service}` : n.service}
      badge={n.status ? <StateLabel text={terms.visitStatus[n.status]} tone={TONE[n.status]} /> : <StateLabel text={w.noVisit} tone="muted" />}
      sub={w.submitted(f.dateShort(n.submittedAt.day), f.clock(n.submittedAt.time), n.staff.name)}
    >
      <SidePanelBody>
        <SidePanelAnswers empty={t.visits.note.noAnswer} rows={n.fields.map((x) => ({ label: x.label, text: answerText(n.answers[x.key], t.common, x.kind) }))} />
        <AddendaList addenda={n.addenda} />
      </SidePanelBody>
      {n.visitId && (
        <SidePanelFoot start={<Link href={`/visits/${n.visitId}`} replace scroll={false} aria-label={`${w.visitOn(f.dateShort(n.start.day))}: ${w.openVisit}`} className="btn">{w.openVisit}</Link>} />
      )}
    </ViewPanel>
  );
}
