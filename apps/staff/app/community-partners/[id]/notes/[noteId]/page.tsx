import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@wizeworks/silicaui-react";
import type { TeamNote } from "@tendline/contracts";
import { NoteRead } from "@/components/note-read";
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
    <article className="flex flex-col gap-6">
      <Breadcrumb>
        <li>
          <Link href="/community-partners">{t.settings.facilities.list}</Link>
        </li>
        <li>
          <Link href={partnerPage(id)}>{one.facility.name}</Link>
        </li>
        <li>
          <span aria-current="page">{w.placeTitle}</span>
        </li>
      </Breadcrumb>
      <NoteRead n={n} about back={{ href: `${partnerPage(id)}/notes`, label: w.placePageTitle }} />
    </article>
  );
}
