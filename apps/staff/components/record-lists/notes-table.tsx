"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { TEAM_NOTE_SORT_START, type NoteScope, type TeamNoteRow, type TeamNoteSort } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { OpenCell, OpenHead } from "@tendline/ui/index-parts";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { noteColumns, noteHref } from "./notes";

/**
 * VISIT-20, D-161: the submitted notes inside a record: when, about whom on a place's page, the service with the note's
 * first words, and who wrote it. Someone the reader does not work with shows by initials, with no words.
 */
export function RecordNotesTable({ scope, items, short = false }: { scope: NoteScope; items: TeamNoteRow[]; short?: boolean }) {
  const { lang, t, f } = useWords();
  const w = listPageWords(lang).record;
  const columns = noteColumns(lang);
  const person = scope.of !== "client";
  const head = (key: TeamNoteSort, className?: string) =>
    short ? <th scope="col" className={className}>{columns[key].label}</th> : <SortHead column={columns[key]} start={TEAM_NOTE_SORT_START} {...(className ? { className } : {})} />;
  return (
    <Card className="@container">
      <Table size="sm" stack="xl">
        <caption className="sr-only">{w.notes}</caption>
        <thead>
          <tr>
            {person && head("client")}
            {head("date")}
            {head("service")}
            {head("writer", person ? "@max-4xl:hidden" : "")}
            <th scope="col">{w.state}</th>
            <OpenHead label={t.shared.index.open} />
          </tr>
        </thead>
        <tbody>
          {items.map((n) => {
            const day = f.label(f.shortDay(n.start.day));
            const name = n.client ? `${n.client.firstName} ${n.client.lastName}` : n.initials;
            const open = (children: React.ReactNode, className: string) => (
              <Link href={noteHref(scope, n.noteId)} scroll={false} className={`row-link ${className}`} aria-label={person ? `${name}: ${w.openNote(day, n.staff.name)}` : w.openNote(day, n.staff.name)}>{children}</Link>
            );
            return (
              <tr key={n.noteId} className="row-link-host">
                {person ? (
                  <>
                    <th scope="row" className="max-w-56 font-normal @max-xl:max-w-none">
                      <span className="flex min-w-0 items-center gap-3">
                        <PersonAvatar name={name} photoId={null} size="sm" label={false} className="flex-none" />
                        {open(name, "min-w-0 truncate font-semibold")}
                      </span>
                    </th>
                    <td className="whitespace-nowrap tabular-nums">{day}</td>
                  </>
                ) : (
                  <th scope="row" className="font-normal whitespace-nowrap tabular-nums">{open(day, "font-semibold")}</th>
                )}
                <td className="w-full max-w-0 min-w-44 @max-xl:max-w-none @max-xl:basis-full">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{n.service}</span>
                    {n.words && <span className="truncate text-sm text-secondary">{n.words}</span>}
                  </span>
                </td>
                <td className={person ? "@xl:@max-4xl:hidden" : ""}>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <PersonAvatar name={n.staff.name} photoId={null} size="sm" label={false} className="flex-none" />
                    {n.staff.name}
                  </span>
                </td>
                <td>
                  <span className="flex flex-col items-start gap-0.5">
                    {n.visitId ? <StateLabel text={w.submitted} tone="ok" /> : <StateLabel text={w.noVisit} tone="muted" />}
                    {person && (
                      <span className="hidden items-center gap-1.5 text-sm whitespace-nowrap text-secondary @xl:@max-4xl:flex">
                        <PersonAvatar name={n.staff.name} photoId={null} size="xs" label={false} className="flex-none" />
                        {n.staff.name}
                      </span>
                    )}
                  </span>
                </td>
                <OpenCell />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
