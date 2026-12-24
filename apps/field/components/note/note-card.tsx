import Link from "next/link";
import { Badge, Button, Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import type { IndividualNotePage } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { progress } from "@/lib/note";

/**
 * D-128: the visit's note as a card on its service log. The note is its own
 * record, written on its own page; the service log only says where it stands.
 * Nothing shows when the visit's service has no note template.
 */
export function NoteCard({ page, today, words }: { page: IndividualNotePage; today: string; words: Words }) {
  const { t, f } = words;
  const w = t.notes;
  if (!page.template) return null;
  const n = page.note;
  const p = progress(page.template.fields, n?.answers ?? {}, page);
  const state = n?.submittedAt ? (
    <StateLabel text={w.done} tone="ok" />
  ) : n ? (
    <StateLabel text={w.draft} tone="warning" />
  ) : (
    <StateLabel text={w.noNoteYet} tone="muted" />
  );
  const line = n?.submittedAt ? w.submittedWhen(f.when(n.submittedAt, today)) : n ? t.note.progress(p.done, p.of) : null;
  return (
    <Card>
      <CardBody className="gap-3">
        <span className="flex flex-wrap items-center gap-2.5">
          <Heading level={2} size={5}>{w.cardTitle}</Heading>
          <Badge variant="soft">{w.optional}</Badge>
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {state}
          {line && <span className="text-sm text-secondary">{line}</span>}
        </span>
        <p className="text-sm text-secondary">{w.cardText}</p>
        <div>
          <Button render={<Link href={`/visits/${page.visit.id}/note`} />}>
            <NotebookPen aria-hidden />
            {n ? w.openShort : w.writeVisitNote}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
