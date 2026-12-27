"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { TEAM_NOTE_SORT_START, type TeamNoteRow, type TeamNoteSort } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import { noteAbout } from "@/components/team-notes";
import { noteColumns, noteHref } from "./columns";
import type { RecordScope } from "./data";

/**
 * VISIT-20, D-161: the team's submitted notes inside a record: when, about whom on a place's page, what it is with its
 * first words, and who wrote it. Someone the reader does not work with shows by initials, with no words (D-91).
 * short: the newest few on a record's first tab, with no sorting. A row opens the note beside the page.
 */
export function RecordNotesTable({ of, items, short = false }: { of: RecordScope["of"]; items: TeamNoteRow[]; short?: boolean }) {
  const words = useWords();
  const { lang, t, f } = words;
  const w = listPageWords(lang).record;
  const columns = noteColumns(words);
  const person = of !== "client";
  const head = (key: TeamNoteSort, className?: string) =>
    short ? <th scope="col" className={className}>{columns[key].label}</th> : <SortHead column={columns[key]} start={TEAM_NOTE_SORT_START} {...(className ? { className } : {})} />;
  // A place's page says who it is about, so the writer gives way first.
  const writer = person ? "@max-4xl:hidden" : "";
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.notes}</caption>
        <thead>
          <tr>
            {person ? head("client") : head("date")}
            {head("service")}
            {person && head("date")}
            {!(person && short) && head("writer", writer)}
            <th scope="col">{w.state}</th>
            <RowOpenHead label={t.teamNotes.openNote} />
          </tr>
        </thead>
        <tbody>
          {items.map((n) => {
            const day = f.label(f.shortDay(n.start.day));
            const name = noteAbout(n);
            const open = (children: React.ReactNode) => (
              <Link href={noteHref(n.noteId)} scroll={false} className="row-link font-semibold whitespace-nowrap" aria-label={person ? `${name}: ${w.openNote(day, n.staff.name)}` : w.openNote(day, n.staff.name)}>{children}</Link>
            );
            return (
              <tr key={n.noteId} className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="font-normal tabular-nums @max-xl:min-w-0 @max-xl:flex-1">
                  {person ? (
                    <span className="flex min-w-0 items-center gap-3">
                      <PersonAvatar name={name} size="sm" label={false} className="flex-none" />
                      {open(name)}
                    </span>
                  ) : (
                    open(day)
                  )}
                </th>
                <td className="w-full max-w-0 min-w-44 @max-xl:order-2 @max-xl:max-w-none @max-xl:basis-full">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold @max-xl:font-normal">{n.service}</span>
                    {n.words && <span className="truncate text-sm text-secondary">{n.words}</span>}
                  </span>
                </td>
                {person && <td className="whitespace-nowrap tabular-nums @max-xl:order-3">{day}</td>}
                {!(person && short) && (
                  <td className={`${writer} @max-xl:order-3`}>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <PersonAvatar name={n.staff.name} size="sm" label={false} className="flex-none" />
                      {n.staff.name}
                    </span>
                  </td>
                )}
                <td className="@max-xl:order-1">{n.visitId ? <StateLabel text={w.submitted} tone="ok" /> : <StateLabel text={w.noVisit} tone="muted" />}</td>
                <RowOpen />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
