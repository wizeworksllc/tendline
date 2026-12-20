import Link from "next/link";
import { Card, CardBody, EmptyState, Heading, List, ListRow } from "@wizeworks/silicaui-react";
import type { MyNoteRow, MyNotes, NoteView } from "@tendline/contracts";
import { ChevronRight, CircleCheck, NotebookPen } from "@tendline/ui/icons";
import type { Words } from "@/components/today/top-card";
import { clientName } from "@/lib/format";
import { groupNotes, notesHref, type NoteHeading } from "@/lib/notes";

const firstName = (name: string) => name.split(" ")[0]!;

/** The row's third line: what is asked, when it is due, or when it was signed. */
function Said({ note: n, today, words: { t, f } }: { note: MyNoteRow; today: string; words: Words }) {
  const w = t.notes;
  if (n.group === "sent_back") {
    const by = n.sentBack?.by ? firstName(n.sentBack.by.name) : f.label(w.office);
    return <span>{n.sentBack?.comment ? w.asked(by, n.sentBack.comment) : w.askedNoWords(n.sentBack?.by?.name ?? w.office)}</span>;
  }
  if (n.group === "late" && n.dueAt) return <span className="font-semibold text-error">{w.wasDue(f.dayTime(n.dueAt, today))}</span>;
  if (n.group === "to_finish" && n.dueAt) return <span>{w.signBy(f.dayTime(n.dueAt, today))}</span>;
  if (n.group === "review" && n.signedAt) return <span>{w.signed(f.dayTime(n.signedAt, today))}</span>;
  return null;
}

/** One note: the whole row opens it (D-64). */
function NoteRow({ note: n, view, client, shown, today, words }: { note: MyNoteRow; view: NoteView; client: string | null; shown: boolean; today: string; words: Words }) {
  const { t, f } = words;
  return (
    <ListRow className={`row-link-host min-h-16 items-center gap-3 border-t border-base-300 px-4 py-2.5 md:px-5 ${shown ? "xl:bg-primary/10" : ""}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Link href={notesHref(view, { open: n.visit.id, client })} className="row-link font-semibold text-base-content no-underline">
            {clientName(n.visit.client)}
          </Link>
          {n.answered && n.answered.of > 0 && <span className="text-sm text-secondary">{t.notes.answered(n.answered.done, n.answered.of)}</span>}
        </span>
        <span className="text-sm text-secondary">{f.label(f.dayTime(n.visit.scheduledStart, today))}</span>
        <span className="text-sm text-secondary">
          <Said note={n} today={today} words={words} />
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-secondary" />
    </ListRow>
  );
}

/** VISIT-19 (D-99): one tab's notes under their headings. `shown`: the one beside the list from 1280 px. */
export function NoteList({ list, shown, words }: { list: MyNotes; shown: string | null; words: Words }) {
  const w = words.t.notes;
  const view = list.view;
  if (!list.items.length) {
    return (
      <Card>
        <CardBody>
          <EmptyState icon={view === "todo" ? <CircleCheck aria-hidden /> : <NotebookPen aria-hidden />} title={w.none[view]} description={w.noneText[view]} />
        </CardBody>
      </Card>
    );
  }
  const title = (h: NoteHeading) => (h === "review" ? w.group.review(list.reviewer?.name ?? null) : h === "approved" ? w.view.approved : w.group[h]);
  return (
    <Card className="overflow-hidden">
      {groupNotes(list.items, list.today).map(({ heading, rows }) => (
        <section key={heading} aria-labelledby={`notes-${heading}`}>
          <Heading id={`notes-${heading}`} level={2} size={6} className={`px-4 pt-4 pb-2 text-sm md:px-5 ${heading === "sent_back" || heading === "late" ? "text-error" : "text-secondary"}`}>
            {title(heading)}
          </Heading>
          <List>
            {rows.map((n) => <NoteRow key={n.visit.id} note={n} view={view} client={list.client} shown={n.visit.id === shown} today={list.today} words={words} />)}
          </List>
        </section>
      ))}
    </Card>
  );
}
