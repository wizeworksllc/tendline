import Link from "next/link";
import { Badge, Button } from "@wizeworks/silicaui-react";
import type { IndividualNotePage } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import { SidePanelSection } from "@tendline/ui/side-panel";
import { StateLabel } from "@/components/state-label";
import type { Words } from "@/components/today/top-card";
import { progress } from "@/lib/note";

/**
 * D-128, D-148: the visit's note on its service log. The note is its own
 * record, written on its own page; the log only says where it stands, and that
 * it can wait. Nothing shows when the visit's service has no note template.
 */
export function NoteCard({ page, today, words, open }: { page: IndividualNotePage; today: string; words: Words; /** The log is not submitted yet. */ open: boolean }) {
  const { t, f } = words;
  const w = t.notes;
  if (!page.template) return null;
  const n = page.note;
  const p = progress(page.template.fields, n?.answers ?? {}, page);
  return (
    <SidePanelSection title={w.cardTitle} action={<Badge variant="soft">{w.optional}</Badge>}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 basis-48 flex-wrap items-center gap-x-3 gap-y-1">
          {n && <StateLabel text={n.submittedAt ? w.done : w.draft} tone={n.submittedAt ? "ok" : "warning"} />}
          <span className="text-secondary">{n?.submittedAt ? w.submittedWhen(f.when(n.submittedAt, today)) : n ? t.note.progress(p.done, p.of) : open ? t.submit.noteOptional : w.noNoteYet}</span>
        </span>
        <Button render={<Link href={`/visits/${page.visit.id}/note`} />} className="max-sm:min-h-11">
          <NotebookPen aria-hidden />
          {n ? w.openShort : w.writeVisitNote}
        </Button>
      </div>
    </SidePanelSection>
  );
}
