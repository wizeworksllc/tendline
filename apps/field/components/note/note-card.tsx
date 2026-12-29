import Link from "next/link";
import type { IndividualNotePage } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import type { Words } from "@/components/today/next-card";

/**
 * D-128, D-169: the visit's clinical note is a record of its own, so on the visit it is only a link: whether it is
 * written, and the way to it. Nothing shows when the visit's service has no note template.
 */
export function NoteCard({ page, today, words: { t, f } }: { page: IndividualNotePage; today: string; words: Words }) {
  const w = t.notes;
  if (!page.template) return null;
  const n = page.note;
  const says = n?.submittedAt ? w.submittedWhen(f.when(n.submittedAt, today)) : n ? w.draft : `${w.notWritten} · ${w.optional.toLowerCase()}`;
  return (
    // slop-ok: a box inside the panel, where a Card is a section with a line above it
    <div className="row-link-host flex items-center gap-3 rounded-box border border-base-300 px-4 py-3">
      <NotebookPen aria-hidden className="size-4 shrink-0 text-secondary" />
      <span className="flex min-w-0 flex-auto flex-col">
        <span className="font-semibold">{w.cardTitle}</span>
        <span className="text-secondary">{says}</span>
      </span>
      <Link href={`/visits/${page.visit.id}/note`} className="link link-primary font-semibold" aria-label={n ? w.openShort : w.writeVisitNote}>
        {n ? w.open : w.addShort}
      </Link>
    </div>
  );
}
