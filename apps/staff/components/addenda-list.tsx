import { Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { NoteAddendum } from "@tendline/contracts";
import { getWords } from "@/lib/lang";

/** VISIT-25: what the writer added under a submitted note, oldest first. Nothing when there is none. */
export async function AddendaList({ addenda }: { addenda: NoteAddendum[] }) {
  if (!addenda.length) return null;
  const { t, f } = await getWords();
  const w = t.visits.note;
  return (
    <div className="flex flex-col gap-2 border-t border-base-300 pt-4">
      <Heading level={3} size={6}>{w.addendaTitle}</Heading>
      <List>
        {addenda.map((a) => (
          <ListRow key={a.id} className="flex-col items-start gap-1 py-2.5">
            <span className="text-sm text-secondary">{w.addedBy(f.dateShort(a.at.day), f.clock(a.at.time), a.by.name)}</span>
            <p className="whitespace-pre-line">{a.body}</p>
          </ListRow>
        ))}
      </List>
    </div>
  );
}
