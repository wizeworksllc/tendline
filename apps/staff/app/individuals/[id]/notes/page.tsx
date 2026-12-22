import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { TEAM_NOTES_PAGE, type TeamNotes } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import { NotesTable } from "@/components/notes-table";
import { Pager } from "@/components/pager";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.clients.notes.pageTitle };
}

/**
 * VISIT-20 (D-128): every submitted individual note about the person, with a
 * visit or with none, newest first, 25 a page. Read only: notes are written in
 * the consultant app, and nobody reviews them.
 */
export default async function ClientNotesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { id } = await params;
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const res = await api(`/me/clients/${encodeURIComponent(id)}/notes?page=${page}`);
  if (res.status === 404 || res.status === 403) notFound();
  if (!res.ok) throw new Error(`GET /me/clients/:id/notes failed with ${res.status}`);
  const notes = (await res.json()) as TeamNotes;
  const { t } = await getWords();
  const w = t.clients.notes;
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-secondary">{w.lede}</p>
      <div className="flex min-w-0 flex-col gap-3 @container">
        {notes.items.length ? (
          <Card>
            <NotesTable rows={notes.items} today={notes.today} href={(n) => `/individuals/${id}/notes/${n.noteId}`} />
          </Card>
        ) : (
          <Card>
            <CardBody>
              <EmptyState icon={<NotebookPen aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        )}
        <Pager page={notes.page} pageSize={TEAM_NOTES_PAGE} total={notes.total} />
      </div>
    </div>
  );
}
