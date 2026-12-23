import { notFound } from "next/navigation";
import { clientName } from "@/lib/format";
import { newNoteHref, NotesList } from "@/components/team-notes";
import { getWords } from "@/lib/lang";
import { myClient } from "../../data";
import { teamNotes } from "@/lib/team-notes";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.teamNotes.title };
}

/** VISIT-20: every submitted note about one individual, for everyone who works with them. `who=mine`: only the reader's own (VISIT-23). VISIT-24: Write note, for their team. */
export default async function IndividualNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string; who?: string }> }) {
  const { id } = await params;
  const asked = await searchParams;
  const page = Math.max(1, Number.parseInt(asked.page ?? "1", 10) || 1);
  const mine = asked.who === "mine";
  const [k, notes, words] = await Promise.all([myClient(id), teamNotes(`/me/clients/${encodeURIComponent(id)}/notes?page=${page}${mine ? "&who=mine" : ""}`), getWords()]);
  if (!k || !notes) notFound();
  const newNote = notes.templates.length ? newNoteHref(id, notes.templates) : undefined;
  return <NotesList notes={notes} base={`/individuals/${id}`} list={{ label: words.t.clients.title, href: "/individuals" }} about={clientName(k.client)} text={mine ? words.t.teamNotes.mineText : words.t.teamNotes.aboutText} newNote={newNote} words={words} />;
}
