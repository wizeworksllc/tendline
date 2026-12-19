import Link from "next/link";
import { Card, CardBody, EmptyState, Table } from "@wizeworks/silicaui-react";
import { NOTE_VIEWS, type MyNotes, type NoteView } from "@tendline/contracts";
import { ChevronRight, NotebookPen } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { LinkTabs } from "@/components/link-tabs";
import { clientName } from "@/lib/format";
import { getWords } from "@/lib/lang";
import { read } from "@/lib/read";

export async function generateMetadata() {
  return { title: (await getWords()).t.notes.title };
}

/**
 * VISIT-19 (D-91): the person's own session notes by where each one stands, so
 * none is lost in the day's list. A row opens the note. On a phone each row is
 * a card; from 36rem of list it is a table, as on Individuals.
 */
export default async function NotesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const asked = (await searchParams).view;
  const view: NoteView = NOTE_VIEWS.find((v) => v === asked) ?? "to_finish";
  const [list, { t, f }] = await Promise.all([read<MyNotes>(`/me/notes?view=${view}`), getWords()]);
  const w = t.notes;
  return (
    <>
      <AppBar title={w.title} />
      <main className={`${PAGE} flex flex-col gap-4 pb-28 md:gap-5 lg:pb-12`}>
        <p className="max-w-prose text-sm text-secondary md:text-base">{w.lede}</p>
        <LinkTabs label={w.views} tabs={NOTE_VIEWS.map((v) => ({ label: w.view[v], href: v === "to_finish" ? "/notes" : `/notes?view=${v}`, count: list.counts[v], current: v === view }))} />
        <Card className="card-table @container">
          {list.items.length === 0 ? (
            <CardBody>
              <EmptyState icon={<NotebookPen aria-hidden />} title={w.none[view]} description={w.noneText[view]} />
            </CardBody>
          ) : (
            <Table size="sm" stack="xl">
              <caption className="sr-only">{`${w.title}, ${w.view[view]}`}</caption>
              <thead>
                <tr>
                  <th scope="col">{w.client}</th>
                  <th scope="col">{w.visit}</th>
                  <th scope="col">{w.service}</th>
                  <th scope="col">{w.time}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{w.open}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((v) => (
                  <tr key={v.id} className="row-link-host">
                    <th scope="row" className="font-normal @max-xl:pe-10">
                      <Link href={`/visits/${v.id}/note`} className="row-link font-semibold">{clientName(v.client)}</Link>
                    </th>
                    <td data-label={w.visit} className="whitespace-nowrap">{f.label(f.dayTime(v.scheduledStart, list.today))}</td>
                    <td data-label={w.service}>{v.service.name}</td>
                    <td data-label={w.time} className="whitespace-nowrap tabular-nums">{f.duration(v.minutes ?? v.scheduledMinutes)}</td>
                    <td aria-hidden className="w-px @max-xl:absolute @max-xl:top-1/2 @max-xl:right-4 @max-xl:-translate-y-1/2 @max-xl:p-0">
                      <ChevronRight className="size-4 text-secondary" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </main>
    </>
  );
}
