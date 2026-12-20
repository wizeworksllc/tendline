import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { NOTE_OWED_GROUPS, NOTE_VIEWS, type MyNotes, type NoteView } from "@tendline/contracts";
import { NotebookPen } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { ClientFilter } from "@/components/client-filter";
import { DoneBar } from "@/components/done-bar";
import { LinkTabs } from "@/components/link-tabs";
import { getWords } from "@/lib/lang";
import { nextOwed, notesHref } from "@/lib/notes";
import { read } from "@/lib/read";
import { NoteList } from "./note-list";
import { NotePanel, openNote } from "./note-panel";

/**
 * VISIT-19 (D-99): Session notes. To do holds every note owed, sent back
 * first; In review and Approved the signed ones. From 1280 px the open note
 * is beside the list: the one asked for (`open`), or the first. Under 1280 px
 * the list and the note are two screens.
 */
export async function NotesScreen({ view, open: asked, client }: { view: NoteView; open?: string; client?: string }) {
  const q = new URLSearchParams({ view, ...(client ? { client } : {}) });
  const [list, words] = await Promise.all([read<MyNotes>(`/me/notes?${q}`), getWords()]);
  const w = words.t.notes;
  const alone = asked !== undefined;
  const id = asked ?? list.items[0]?.visit.id ?? null;
  const opened = id ? await openNote(id) : null;
  const back = notesHref(view, { client: list.client });
  // Under 1280 px a note's own screen leaves the list out.
  const listOnly = alone ? "max-xl:hidden" : "";
  const c = list.counts;
  const owed = NOTE_OWED_GROUPS.filter((g) => c[g] > 0).map((g) => w.owed[g](c[g])).join(", ");
  // Only what the person owes is counted: four tabs' worth of numbers did not fit a phone (D-99).
  const count: Partial<Record<NoteView, number>> = { todo: c.sent_back + c.late + c.to_finish };
  return (
    <>
      <AppBar
        {...(alone ? { start: <span className="xl:hidden"><BackLink href={back} label={w.backToNotes} /></span> } : {})}
        title={
          alone ? (
            <>
              <span className="xl:hidden">{w.one}</span>
              <span className="max-xl:hidden">{w.title}</span>
            </>
          ) : (
            w.title
          )
        }
        sync
      />
      <main className={`${PAGE} flex flex-1 flex-col gap-4 md:gap-5 lg:pb-12 ${alone ? "pb-36" : "pb-28"}`}>
        <div className={`flex flex-col gap-3 ${listOnly}`}>
          <p className="text-secondary">{owed || w.allSigned}</p>
          <LinkTabs label={w.views} tabs={NOTE_VIEWS.map((x) => ({ label: w.view[x], href: notesHref(x), current: x === view, ...(count[x] === undefined ? {} : { count: count[x] }) }))} />
        </div>
        <div className={`contents ${listOnly}`}>
          <DoneBar label={w.open} />
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(22rem,1fr)_minmax(0,1.6fr)]">
          <div className={`flex min-w-0 flex-col gap-4 ${listOnly}`}>
            {view === "approved" && (
              <ClientFilter
                label={w.individual}
                everyone={w.everyone}
                clients={list.clients}
                value={list.client}
                hrefs={Object.fromEntries([["", notesHref("approved")], ...list.clients.map((c) => [c.id, notesHref("approved", { client: c.id })])])}
              />
            )}
            <NoteList list={list} shown={opened ? id : null} words={words} />
          </div>
          {opened ? (
            <section aria-label={w.one} className={`min-w-0 ${alone ? "" : "max-xl:hidden"}`}>
              <NotePanel
                page={opened.page}
                mine={opened.mine}
                row={list.items.find((n) => n.visit.id === id) ?? null}
                reviewer={list.reviewer}
                next={id ? nextOwed(list.items, id) : null}
                today={list.today}
                words={words}
              />
            </section>
          ) : (
            alone && (
              <Card>
                <CardBody>
                  <EmptyState icon={<NotebookPen aria-hidden />} title={w.notFound} description={w.notFoundText} />
                </CardBody>
              </Card>
            )
          )}
        </div>
      </main>
    </>
  );
}
