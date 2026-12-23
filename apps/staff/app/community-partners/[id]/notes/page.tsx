import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { PageHeader } from "@tendline/ui/page-header";
import { TEAM_NOTES_PAGE } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import { NotesTable } from "@/components/notes-table";
import { Pager } from "@/components/pager";
import { PageCrumbs } from "@/components/record-parts";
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
    <div className="flex flex-col gap-page">
      <PageCrumbs items={[{ label: t.settings.facilities.list, href: "/community-partners" }, { label: one.facility.name, href: partnerPage(id) }, { label: w.placeTitle }]} />
      <PageHeader title={w.placePageTitle} description={w.placeLede} />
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
    </div>
  );
}
