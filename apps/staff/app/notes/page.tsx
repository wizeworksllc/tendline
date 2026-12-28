import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { listSize, MY_NOTE_FILTERS, roleCan, TEAM_NOTE_SORT_START, type OfficeNoteQuery } from "@tendline/contracts";
import { NotebookPen, Plus } from "@tendline/ui/icons";
import { IndexList } from "@tendline/ui/index-parts";
import { ListSearch } from "@tendline/ui/list-rows";
import { PageHeader } from "@tendline/ui/page-header";
import { IndexFilters, ListFoot } from "@/components/list-parts";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { currentUser } from "@/lib/session";
import { noteSorts } from "./columns";
import { listNotes } from "./data";
import { NoteResults, NotesTable } from "./notes-table";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getWords()).t.clinicalNotes.title };
}

/**
 * VISIT-36 (D-169): clinical notes in one place: every submitted note the reader may read, and the drafts they still
 * have to finish. D-131, D-159, the index page standard: the header, the search bar, then the list and its foot.
 * Nobody approves a note, so no state here says so.
 */
export default async function ClinicalNotesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [raw, can, me, { t }] = await Promise.all([searchParams, rights(), currentUser(), getWords()]);
  if (!can.see.notes) notFound();
  const w = t.clinicalNotes;
  const status = MY_NOTE_FILTERS.find((x) => x === raw.status) ?? "all";
  const mine = raw.who === "mine";
  const filters: OfficeNoteQuery = { status, size: String(listSize(raw.size)), ...(mine ? { who: "mine" } : {}), ...(raw.sort ? { sort: raw.sort } : {}), page: raw.page ?? "1" };
  const list = await listNotes(filters);
  const writes = roleCan(me?.roles ?? [], "individual_notes", "write");
  const none = status === "drafts" ? [w.noDrafts, w.noDraftsText] : mine || status === "submitted" ? [w.noMatch, w.noMatchText] : [w.none, w.noneText];
  return (
    <ListSearch>
      <div className="flex flex-col gap-page">
        <PageHeader
          title={w.title}
          description={w.lede}
          actions={
            <>
              <SetUp page="notes" />
              {writes && (
                <Link href="/notes/new" scroll={false} className="btn btn-primary">
                  <Plus aria-hidden />
                  {w.add}
                </Link>
              )}
            </>
          }
        />
        <IndexList
          toolbar={
            <IndexFilters
              find="findNoteOrPerson"
              filters={[
                { key: "status", label: w.state, icon: "status", start: "all", options: MY_NOTE_FILTERS.map((x) => ({ value: x, label: w.filter[x], count: list.counts[x] })) },
                { key: "who", label: w.writer, icon: "staff", options: [{ value: "", label: w.everyone }, { value: "mine", label: w.me }] },
              ]}
              sorts={{ columns: Object.values(noteSorts(t)), start: TEAM_NOTE_SORT_START }}
            />
          }
        >
          <NoteResults filters={filters}>
            {list.items.length ? (
              <>
                <NotesTable items={list.items} />
                <ListFoot page={list.page} total={list.total} />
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
      </div>
    </ListSearch>
  );
}
