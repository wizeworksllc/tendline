import Link from "next/link";
import { Button, Card, CardBody, EmptyState, Heading, List, ListRow, Table } from "@wizeworks/silicaui-react";
import { TEAM_NOTES_PAGE, type TeamNoteRow, type TeamNotes } from "@tendline/contracts";
import { ChevronRight, NotebookPen, Plus } from "@tendline/ui/icons";
import { AppBar, PAGE } from "@/components/app-bar";
import { BackLink } from "@/components/back-link";
import { Pager } from "@/components/pager";
import { PageCrumbs, type Crumb } from "@/components/record-parts";
import { StateLabel, statusTone, type Tone } from "@/components/state-label";
import { clientName } from "@/lib/format";
import type { getWords } from "@/lib/lang";

type Words = Awaited<ReturnType<typeof getWords>>;

/** How many notes a card on another page shows before "See all". */
const ON_A_CARD = 3;

/** The person by name when the reader works with them, else by initials (D-91). */
export const noteAbout = (n: Pick<TeamNoteRow, "client" | "initials">) => (n.client ? clientName(n.client) : n.initials);

const noteHref = (n: TeamNoteRow, from: string) => `/notes/${n.noteId}?from=${from}`;

/** The visit's state, or "No visit" for a note that has none (D-128). */
export const noteState = (status: TeamNoteRow["status"], { t, terms }: Pick<Words, "t" | "terms">): { text: string; tone: Tone } =>
  status ? { text: terms.visitStatus[status], tone: statusTone(status) } : { text: t.teamNotes.noVisit, tone: "muted" };

/** VISIT-24: where Write note goes. With one template it opens the note at once. */
export const newNoteHref = (clientId: string, templates: TeamNotes["templates"]) =>
  `/notes/new?about=${clientId}${templates.length === 1 ? `&template=${templates[0]!.id}` : ""}`;

/** VISIT-20: the newest submitted notes on an individual's or a facility's page. `who` names the person on each row. */
export function NotesCard({ notes, base, who = false, words: { t, f, terms } }: { notes: TeamNotes; base: string; who?: boolean; words: Words }) {
  const w = t.teamNotes;
  return (
    <section aria-labelledby="team-notes" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <Heading level={2} size={5} id="team-notes">{w.title}</Heading>
        {notes.total > ON_A_CARD && <Link href={`${base}/notes`} className="link link-primary text-sm font-semibold max-lg:py-2.5">{w.all(notes.total)}</Link>}
      </div>
      <Card className="overflow-hidden">
        {notes.items.length ? (
          <List aria-labelledby="team-notes">
            {notes.items.slice(0, ON_A_CARD).map((n) => {
              const when = f.label(f.dayTime(n.start, notes.today));
              return (
                <ListRow key={n.noteId} className="row-link-host min-h-16 items-center gap-3 px-4 py-3 md:px-5">
                  {/* A phone puts the state under the words, so both keep the whole line. */}
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <Link href={noteHref(n, base)} className="row-link font-semibold text-base-content no-underline">{who ? `${noteAbout(n)}, ${when}` : when}</Link>
                      <span className="text-sm text-secondary">{`${n.service}, ${w.writtenBy(n.staff.name)}`}</span>
                    </span>
                    <StateLabel {...noteState(n.status, { t, terms })} />
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
                </ListRow>
              );
            })}
          </List>
        ) : (
          <CardBody>
            <p className="text-sm text-secondary">{w.noneText}</p>
          </CardBody>
        )}
      </Card>
    </section>
  );
}

/** VISIT-20: every submitted note, with a visit or none, 25 a page. On a phone each row is a card; from 36rem of list it is a table, as on Service logs. */
export function NotesList({ notes, base, list, about, text, who = false, newNote, words: { t, f, terms } }: { notes: TeamNotes; base: string; list: Crumb; about: string; text: string; who?: boolean; newNote?: string; words: Words }) {
  const w = t.teamNotes;
  // D-131: from 1024 px the breadcrumb: the list, the record, its notes.
  const crumbs = [list, { label: about, href: base }, { label: w.title }];
  return (
    <>
      <AppBar start={<BackLink href={base} label={w.back} className="lg:hidden" />} crumb={<PageCrumbs items={crumbs} />} title={w.title} />
      <main className={`${PAGE} flex flex-col gap-page pb-28 lg:pb-12`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <span className="text-xl font-semibold">{about}</span>
            <p className="max-w-prose text-sm text-secondary md:text-base">{text}</p>
          </div>
          {/* VISIT-24: a note about this individual with no visit, for someone on their team. */}
          {newNote && (
            <Button render={<Link href={newNote} />} className="shrink-0 max-sm:min-h-11 max-sm:w-full">
              <Plus aria-hidden />
              {t.notes.newNote}
            </Button>
          )}
        </div>
        <Card className="card-table @container">
          {notes.items.length === 0 ? (
            <CardBody>
              <EmptyState icon={<NotebookPen aria-hidden />} title={w.none} description={w.noneText} />
            </CardBody>
          ) : (
            <Table size="sm" stack="xl">
              <caption className="sr-only">{w.title}</caption>
              <thead>
                <tr>
                  {who && <th scope="col">{w.individual}</th>}
                  <th scope="col">{w.visit}</th>
                  <th scope="col">{w.service}</th>
                  <th scope="col">{w.staff}</th>
                  <th scope="col">{w.state}</th>
                  <th scope="col" className="w-px"><span className="sr-only">{t.teamNotes.openNote}</span></th>
                </tr>
              </thead>
              <tbody>
                {notes.items.map((n) => {
                  const when = f.label(f.dayTime(n.start, notes.today));
                  return (
                    <tr key={n.noteId} className="row-link-host">
                      <th scope="row" className="font-normal whitespace-nowrap @max-xl:pe-10">
                        <Link href={noteHref(n, `${base}/notes`)} className="row-link font-semibold">{who ? noteAbout(n) : when}</Link>
                      </th>
                      {who && <td data-label={w.visit} className="whitespace-nowrap">{when}</td>}
                      <td data-label={w.service}>{n.service}</td>
                      <td data-label={w.staff}>{n.staff.name}</td>
                      <td data-label={w.state}><StateLabel {...noteState(n.status, { t, terms })} size="sm" /></td>
                      <td aria-hidden className="w-px @max-xl:absolute @max-xl:top-1/2 @max-xl:right-4 @max-xl:-translate-y-1/2 @max-xl:p-0">
                        <ChevronRight className="size-4 text-secondary" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>
        <Pager page={notes.page} pageSize={TEAM_NOTES_PAGE} total={notes.total} />
      </main>
    </>
  );
}
