import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MY_NOTE_FILTERS, MY_NOTES_PAGE, type MyNotes } from "@tendline/contracts";
import { NotebookPen, Plus } from "@tendline/ui/icons";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexList } from "@/components/index-parts";
import { Pager } from "@/components/pager";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { NoteFilters, NoteSearch, NotesTable } from "./notes-table";

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.title };
}

/**
 * VISIT-24 (D-128, D-151): the person's own individual notes, one table like
 * Service logs: the drafts they can still finish first, then the ones they
 * submitted, 25 a page. D-131, the index page standard: Which notes (kept as
 * `?status=`) and the search, then the table. Write note asks who it is about.
 */
export default async function MyNotesPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  const raw = await searchParams;
  const asked = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);
  const status = MY_NOTE_FILTERS.find((x) => x === raw.status) ?? "all";
  const [notes, { t }] = await Promise.all([read<MyNotes>(`/me/notes?status=${status}&page=${asked}`), getWords()]);
  const w = t.notes;
  const none = status === "drafts" && notes.counts.all ? [w.noDrafts, w.noDraftsText] : status === "submitted" && notes.counts.all ? [w.noSubmitted, w.noSubmittedText] : [w.none, w.noneText];
  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} flex flex-1 flex-col gap-page pb-28 lg:pb-12`}>
        <PageLede
          actions={
            <Link href="/notes/new" className="btn btn-primary">
              <Plus aria-hidden />
              {w.newNote}
            </Link>
          }
        >
          {w.lede}
        </PageLede>
        <NoteSearch>
          <IndexList toolbar={<NoteFilters counts={notes.counts} />}>
            {notes.items.length ? (
              <>
                <NotesTable list={notes} status={status} />
                <Pager page={notes.page} pageSize={MY_NOTES_PAGE} total={notes.total} always />
              </>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState icon={<NotebookPen aria-hidden />} title={none[0]!} description={none[1]!} />
                </CardBody>
              </Card>
            )}
          </IndexList>
        </NoteSearch>
      </main>
    </>
  );
}
