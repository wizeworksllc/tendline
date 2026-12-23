import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { MY_NOTE_FILTERS, MY_NOTES_PAGE, type MyNoteRow, type MyNotes } from "@tendline/contracts";
import { ChevronRight, NotebookPen } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { IndexFilters } from "@/components/index-filters";
import { Pager } from "@/components/pager";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";
import { IndexList } from "@/components/index-parts";

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.title };
}

/** A visit's draft is written from the visit; every other note opens as itself. */
const hrefOf = (n: MyNoteRow) => (n.visitId && !n.submittedAt ? `/visits/${n.visitId}/note` : `/notes/${n.id}?from=/notes`);

/**
 * VISIT-24 (D-128): the person's own individual notes. Every draft they can
 * still finish comes first, then the ones they submitted, 25 a page. On a phone
 * each submitted note is a card; from 36rem of list it is a table, as on an
 * individual's Notes list.
 * D-131, the index page standard: one filter, Which notes (all, the drafts or the submitted ones, kept as
 * `?status=`), then the lists. Individuals show by first name and initial, never in the address.
 */
export default async function MyNotesPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  const raw = await searchParams;
  const asked = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);
  const status = MY_NOTE_FILTERS.find((x) => x === raw.status) ?? "all";
  const [notes, { t, f }] = await Promise.all([read<MyNotes>(`/me/notes?page=${asked}`), getWords()]);
  const w = t.notes;
  const when = (n: MyNoteRow) => (n.visitId ? f.label(f.dayTime(n.start, notes.today)) : `${f.label(f.dayTime(n.start, notes.today))}, ${w.noVisit.toLowerCase()}`);
  const nothing = !notes.drafts.length && !notes.total;
  const counts = { all: notes.drafts.length + notes.total, drafts: notes.drafts.length, submitted: notes.total };
  return (
    <>
      <AppBar title={w.title} sync />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:max-w-5xl lg:pb-12`}>
        <p className="max-w-prose text-secondary">{w.lede}</p>
        {nothing ? (
          <Card>
            <CardBody>
              <EmptyState icon={<NotebookPen aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          </Card>
        ) : (
          <IndexList cards={true}
            toolbar={
              <IndexFilters
                path="/notes"
                title={w.title}
                filters={[{ key: "status", label: w.shown, place: "row", start: "all", options: MY_NOTE_FILTERS.map((x) => ({ value: x, label: w.filter[x], count: counts[x] })) }]}
              />
            }
          >
            <div className="flex flex-col gap-page">
              {status === "drafts" && !notes.drafts.length && (
                <Card>
                  <CardBody>
                    <EmptyState icon={<NotebookPen aria-hidden />} title={w.noDrafts} description={w.noDraftsText} />
                  </CardBody>
                </Card>
              )}
              {status !== "submitted" && notes.drafts.length > 0 && (
                <section aria-labelledby="drafts" className="flex flex-col gap-3">
                  <Heading level={2} size={5} id="drafts">{w.drafts}</Heading>
                  <Card className="overflow-hidden">
                    <List aria-labelledby="drafts">
                      {notes.drafts.map((n) => (
                        <ListRow key={n.id} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <Link href={hrefOf(n)} className="row-link font-semibold text-base-content no-underline">{clientName(n.client)}</Link>
                            <span className="text-sm text-secondary">{`${n.service}, ${when(n)}`}</span>
                            <span className="text-sm text-secondary">{w.saved(f.label(f.dayTime(n.savedAt, notes.today)))}</span>
                          </span>
                          <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                        </ListRow>
                      ))}
                    </List>
                  </Card>
                </section>
              )}
              {status !== "drafts" && (
                <section aria-labelledby="submitted" className="flex flex-col gap-3">
                  <Heading level={2} size={5} id="submitted">{w.submitted}</Heading>
                  <Card className="card-table @container">
                    {notes.submitted.length === 0 ? (
                      <CardBody>
                        <p className="text-sm text-secondary">{t.teamNotes.noneText}</p>
                      </CardBody>
                    ) : (
                      <Table size="sm" stack="xl">
                        <caption className="sr-only">{w.submitted}</caption>
                        <thead>
                          <tr>
                            <th scope="col">{w.individual}</th>
                            <th scope="col">{w.when}</th>
                            <th scope="col">{w.service}</th>
                            <th scope="col">{w.addendaTitle}</th>
                            <th scope="col" className="w-px"><span className="sr-only">{w.openNote}</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {notes.submitted.map((n) => (
                            <tr key={n.id} className="row-link-host">
                              <th scope="row" className="font-normal whitespace-nowrap @max-xl:pe-10">
                                <Link href={hrefOf(n)} className="row-link font-semibold">{clientName(n.client)}</Link>
                              </th>
                              <td data-label={w.when} className="whitespace-nowrap">{when(n)}</td>
                              <td data-label={w.service}>{n.service}</td>
                              <td data-label={w.addendaTitle} className="text-secondary">{n.addenda ? w.addenda(n.addenda) : w.noAddenda}</td>
                              <td aria-hidden className="w-px @max-xl:absolute @max-xl:top-1/2 @max-xl:right-4 @max-xl:-translate-y-1/2 @max-xl:p-0">
                                <ChevronRight className="size-4 text-secondary" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </Card>
                  <Pager page={notes.page} pageSize={MY_NOTES_PAGE} total={notes.total} />
                </section>
              )}
            </div>
          </IndexList>
        )}
      </main>
    </>
  );
}
