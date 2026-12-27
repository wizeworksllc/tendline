import Link from "next/link";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { MY_NOTE_FILTERS, MY_NOTE_SORT_START, type MyNotes, type ServiceLogAttention } from "@tendline/contracts";
import { NotebookPen, Plus } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { AppBar, PAGE, PageLede } from "@/components/app-bar";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { LogNotices } from "@/components/service-logs/usage";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { noteColumns } from "./columns";
import { NoteResults, NotesTable } from "./notes-table";

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.title };
}

/**
 * VISIT-24 (D-128, D-151): the person's own individual notes, one table like
 * Service logs: the drafts they can still finish first, then the ones they
 * submitted. D-131, D-159, the index page standard: the search bar (Which notes is its filter, kept as `?status=`),
 * then the table. Write note asks who it is about. The pill has the service logs sent back (APPR-03): nobody
 * reviews a note itself.
 */
export default async function MyNotesPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string; sort?: string; size?: string }> }) {
  const raw = await searchParams;
  const status = MY_NOTE_FILTERS.find((x) => x === raw.status) ?? "all";
  const filters = { status, ...(raw.sort ? { sort: raw.sort } : {}), ...(raw.size ? { size: raw.size } : {}) };
  const [notes, attention, { t }] = await Promise.all([read<MyNotes>(`/me/notes?${new URLSearchParams({ ...filters, page: raw.page ?? "1" })}`), read<ServiceLogAttention>("/me/service-logs/attention"), getWords()]);
  const w = t.notes;
  const none = status === "drafts" && notes.counts.all ? [w.noDrafts, w.noDraftsText] : status === "submitted" && notes.counts.all ? [w.noSubmitted, w.noSubmittedText] : [w.none, w.noneText];
  return (
    <ListSearch>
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
        <IndexList
          toolbar={
            <IndexFilters
              filters={[{ key: "status", label: w.shown, icon: "status", start: "all", options: MY_NOTE_FILTERS.map((x) => ({ value: x, label: w.filter[x], count: notes.counts[x] })) }]}
              sorts={{ columns: Object.values(noteColumns(t)), start: MY_NOTE_SORT_START }}
            />
          }
        >
          <NoteResults filters={filters}>
            {notes.items.length ? (
              <>
                <NotesTable list={notes} />
                <ListFoot page={notes.page} total={notes.total} />
              </>
            ) : (
              <Card>
                <CardBody>
                  <EmptyState icon={<NotebookPen aria-hidden />} title={none[0]!} description={none[1]!} />
                </CardBody>
              </Card>
            )}
          </NoteResults>
        </IndexList>
        <LogNotices attention={{ ...attention, groups: attention.groups.filter((g) => g.key === "sent_back") }} />
      </main>
    </ListSearch>
  );
}
