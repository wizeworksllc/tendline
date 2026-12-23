import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { TeamNote } from "@tendline/contracts";
import { NoteRead } from "@/components/note-read";
import { PageCrumbs } from "@/components/record-parts";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { getPartner } from "../../../data";
import { partnerPage } from "../../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.visits.note.title };
}

/** VISIT-20, VISIT-25: one submitted note about someone at this place, read only, with its addenda. */
export default async function PlaceNotePage({ params }: { params: Promise<{ id: string; noteId: string }> }) {
  const { id, noteId } = await params;
  const [one, res, { t }] = await Promise.all([getPartner(id), api(`/me/team-notes/${encodeURIComponent(noteId)}`), getWords()]);
  if (!one || res.status === 404 || res.status === 403) notFound();
  if (!res.ok) throw new Error(`GET /me/team-notes/:id failed with ${res.status}`);
  const n = (await res.json()) as TeamNote;
  const w = t.clients.notes;
  return (
    <article className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.settings.facilities.list, href: "/community-partners" }, { label: one.facility.name, href: partnerPage(id) }, { label: w.placeTitle, href: `${partnerPage(id)}/notes` }, { label: t.visits.note.title }]} />
      <NoteRead n={n} about back={{ href: `${partnerPage(id)}/notes`, label: w.placePageTitle }} />
    </article>
  );
}
