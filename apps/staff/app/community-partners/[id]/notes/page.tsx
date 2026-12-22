import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { TEAM_NOTES_PAGE } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import { NotesTable } from "@/components/notes-table";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { getPartner, getPlaceNotes } from "../../data";
import { partnerPage } from "../../partners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clients.notes.placePageTitle };
}

/**
 * VISIT-20 (D-128): every submitted note about the people who belong at this
 * place now, newest first, 25 a page. Read only; nobody reviews notes.
 */
export default async function PlaceNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ id }, sp, can] = await Promise.all([params, searchParams, rights()]);
  if (!can.see.notes) notFound();
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [one, notes, { t }] = await Promise.all([getPartner(id), getPlaceNotes(id, page), getWords()]);
  if (!one || !notes) notFound();
  const w = t.clients.notes;
  return (
    <article aria-labelledby="notes-title" className="flex flex-col gap-6">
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
      <header className="flex flex-col gap-1.5">
        <h1 id="notes-title">{w.placePageTitle}</h1>
        <p className="max-w-prose text-secondary">{w.placeLede}</p>
      </header>
      <div className="flex min-w-0 flex-col gap-3 @container">
        <Card>
          {notes.items.length ? (
            <NotesTable rows={notes.items} today={notes.today} individual href={(n) => `${partnerPage(id)}/notes/${n.noteId}`} />
          ) : (
            <CardBody>
              <EmptyState icon={<NotebookPen aria-hidden />} title={w.placeNone} description={w.noneText} />
            </CardBody>
          )}
        </Card>
        <Pager page={notes.page} pageSize={TEAM_NOTES_PAGE} total={notes.total} />
      </div>
    </article>
  );
}
