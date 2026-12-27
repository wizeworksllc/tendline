import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "@tendline/ui/icons";
import { person } from "@/app/individuals/data";
import { recentNotes } from "@/components/record-lists/data";
import { RecordNotes, type Asked } from "@/components/record-lists/record-lists";
import { newNoteHref } from "@/components/team-notes";
import { getWords } from "@/lib/lang";

/** VISIT-20, D-161: every submitted note about one individual, for everyone who works with them. `who=mine`: only the reader's own. VISIT-24: New note, for their team. */
export default async function PersonNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Asked> }) {
  const [{ id }, asked, { t }] = await Promise.all([params, searchParams, getWords()]);
  await person(id);
  const notes = await recentNotes({ of: "client", id });
  if (!notes) notFound();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-secondary">{t.clients.notes.text}</p>
        {notes.templates.length > 0 && (
          <Link href={newNoteHref(id, notes.templates)} className="btn max-sm:min-h-11 max-sm:w-full">
            <Plus aria-hidden />
            {t.notes.newNote}
          </Link>
        )}
      </div>
      <RecordNotes scope={{ of: "client", id }} asked={asked} />
    </>
  );
}
