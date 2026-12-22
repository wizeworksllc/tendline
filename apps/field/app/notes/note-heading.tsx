import type { IndividualNoteDraft } from "@tendline/contracts";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";

/** Whom a note with no visit is about, and the template it is on. */
export async function NoteHeading({ draft }: { draft: Pick<IndividualNoteDraft, "client" | "template"> }) {
  const { t } = await getWords();
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xl font-semibold">{clientName(draft.client)}</span>
      <span>{draft.template.name}</span>
      <span className="text-sm text-secondary">{t.notes.noVisit}</span>
    </div>
  );
}
