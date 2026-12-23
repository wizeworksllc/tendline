import { notFound } from "next/navigation";
import type { MyPartner } from "@tendline/contracts";
import { NotesList } from "@/components/team-notes";
import { getWords } from "@/lib/lang";
import { readOne } from "@/lib/read";
import { teamNotes } from "@/lib/team-notes";

// The tab title stays generic: a client's name is PHI and browser history keeps titles.
export async function generateMetadata() {
  return { title: (await getWords()).t.teamNotes.title };
}

/** VISIT-20: every signed note about the people at a facility now, for someone the office assigned there. */
export default async function PartnerNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { id } = await params;
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const [place, notes, words] = await Promise.all([
    readOne<MyPartner>(`/me/places/partners/${encodeURIComponent(id)}`),
    teamNotes(`/me/places/partners/${encodeURIComponent(id)}/notes?page=${page}`),
    getWords(),
  ]);
  if (!notes) notFound();
  return <NotesList notes={notes} base={`/community-partners/${id}`} list={{ label: words.t.places.partnersTitle, href: "/community-partners" }} about={place.name} text={words.t.teamNotes.hereText} who words={words} />;
}
