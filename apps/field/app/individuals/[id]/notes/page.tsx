import { notFound } from "next/navigation";
import { clientName } from "@/lib/format";
import { NotesList } from "@/components/team-notes";
import { getWords } from "@/lib/lang";
import { myClient } from "../../data";
import { teamNotes } from "@/lib/team-notes";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.teamNotes.title };
}

/** VISIT-20: every signed note about one individual, for everyone who works with them. */
export default async function IndividualNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { id } = await params;
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const [k, notes, words] = await Promise.all([myClient(id), teamNotes(`/me/clients/${encodeURIComponent(id)}/notes?page=${page}`), getWords()]);
  if (!k || !notes) notFound();
  return <NotesList notes={notes} base={`/individuals/${id}`} about={clientName(k.client)} text={words.t.teamNotes.aboutText} words={words} />;
}
