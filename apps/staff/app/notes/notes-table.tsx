"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { TEAM_NOTE_SORT_START, type OfficeNoteQuery, type OfficeNoteRow, type OfficeNotes, type TeamNoteSort } from "@tendline/contracts";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { NoteState } from "@/components/notes/note-state";
import { PersonAvatar } from "@/components/person-avatar";
import { findNotes } from "./actions";
import { noteSorts } from "./columns";

/** The notes the page drew, or the ones that hold the words typed in the search bar. */
export function NoteResults({ filters, children }: { filters: OfficeNoteQuery; children: React.ReactNode }) {
  const w = useWords().t.clinicalNotes;
  return (
    <FoundList filters={filters} find={findNotes} words={{ searching: w.searching, none: w.noMatch, noneText: w.noMatchText, found: w.found }} show={(list: OfficeNotes) => <NotesTable items={list.items} />}>
      {children}
    </FoundList>
  );
}

/** VISIT-36: each note by its day, whom it is about with its first words, who wrote it and where it stands. A draft opens the form to finish it. */
export function NotesTable({ items }: { items: OfficeNoteRow[] }) {
  const { t, f } = useWords();
  const w = t.clinicalNotes;
  const columns = noteSorts(t);
  const head = (key: TeamNoteSort, className?: string) => <SortHead column={columns[key]} start={TEAM_NOTE_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.title}</caption>
        <thead>
          <tr>
            {head("date")}
            {head("client")}
            {head("writer")}
            <th scope="col">{w.state}</th>
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((n) => {
            const day = f.label(f.dateShort(n.start.day));
            const name = n.client ? `${n.client.firstName} ${n.client.lastName}` : n.initials;
            const draft = n.state === "draft";
            return (
              <tr key={n.noteId} className="row-link-host">
                <td className="font-semibold whitespace-nowrap tabular-nums @max-xl:hidden">{day}</td>
                <th scope="row" className="w-full max-w-0 min-w-52 font-normal @max-xl:max-w-none @max-xl:flex-1">
                  <span className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                    <span className="flex min-w-0 flex-col">
                      <span className="flex min-w-0 items-baseline gap-1">
                        <Link href={draft ? `/notes/${n.noteId}/edit` : `/notes/${n.noteId}`} scroll={false} className="row-link truncate font-semibold" aria-label={draft ? w.finishOf(name, day) : w.open(name, day)}>{name}</Link>
                        {/* On a phone a row is two lines: the day goes beside the name. */}
                        <span className="flex-none font-semibold @xl:hidden">· {day}</span>
                      </span>
                      <span className="truncate text-sm text-secondary">{n.words ?? n.service}</span>
                    </span>
                  </span>
                </th>
                <td className="whitespace-nowrap @max-xl:hidden">{n.staff.name}</td>
                <td className={draft ? undefined : "@max-xl:hidden"}><NoteState state={n.state} /></td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
