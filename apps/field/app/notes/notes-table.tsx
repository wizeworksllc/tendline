"use client";

import Link from "next/link";
import { Card, Table } from "@wizeworks/silicaui-react";
import { MY_NOTE_SORT_START, type MyNoteRow, type MyNotes, type MyNoteSearch } from "@tendline/contracts";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { SortHead } from "@/components/list-parts";
import { PersonAvatar } from "@/components/person-avatar";
import { ROW_ROOM, RowOpen, RowOpenHead } from "@/components/row-open";
import { StateLabel } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { findMyNotes } from "./actions";
import { noteColumns } from "./columns";

/** A draft opens to write, a visit's from its visit; a submitted note opens in the side panel. */
const hrefOf = (n: MyNoteRow) => (n.visitId && !n.submittedAt ? `/visits/${n.visitId}/note` : n.submittedAt ? `/notes/${n.id}` : `/notes/${n.id}/edit`);

/**
 * VISIT-24, D-159: the notes the page drew, or the ones an individual's name or UCI typed in the search bar finds. The
 * list comes a page at a time, so the API looks through every note.
 */
export function NoteResults({ filters, children }: { filters: Omit<MyNoteSearch, "q">; children: React.ReactNode }) {
  const { t } = useWords();
  const w = t.notes;
  return (
    <FoundList filters={filters} find={findMyNotes} words={{ searching: w.searching, none: w.noMatch, noneText: w.noMatchText, found: w.found }} show={(list) => <NotesTable list={list} />}>
      {children}
    </FoundList>
  );
}

/** VISIT-24, D-151: the person's notes, the same table as Service logs: who, when, the service, and where it stands. In a narrow space each row is a card. */
export function NotesTable({ list }: { list: MyNotes }) {
  const { t, f } = useWords();
  const w = t.notes;
  const columns = noteColumns(t);
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <SortHead column={columns.name} start={MY_NOTE_SORT_START} />
            <SortHead column={columns.date} start={MY_NOTE_SORT_START} />
            <SortHead column={columns.service} start={MY_NOTE_SORT_START} />
            <SortHead column={columns.state} start={MY_NOTE_SORT_START} />
            <RowOpenHead label={t.index.open} />
          </tr>
        </thead>
        <tbody>
          {list.items.map((n) => {
            const name = clientName(n.client);
            return (
              <tr key={n.id} className={`row-link-host ${ROW_ROOM}`}>
                <th scope="row" className="font-normal @max-xl:self-start @max-xl:flex-1 @max-xl:basis-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} size="sm" label={false} className="flex-none" />
                    <Link href={hrefOf(n)} className="row-link font-semibold whitespace-nowrap">{name}</Link>
                  </div>
                </th>
                <td className="whitespace-nowrap tabular-nums @max-xl:order-2 @max-xl:basis-full">
                  <div className="flex flex-col @max-xl:flex-row @max-xl:items-baseline @max-xl:gap-2">
                    <span>{f.label(f.shortDay(n.start.day))}</span>
                    <span className="text-sm text-secondary">{n.visitId ? f.clock(n.start.time) : w.noVisit}</span>
                  </div>
                </td>
                <td className="w-full max-w-0 min-w-56 @max-xl:order-3 @max-xl:basis-full @max-xl:max-w-none">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold" title={n.service}>{n.service}</span>
                    {n.addenda > 0 && <span className="text-sm text-secondary">{w.addenda(n.addenda)}</span>}
                  </div>
                </td>
                <td className="@max-xl:order-1">
                  <div className="flex flex-col items-start gap-0.5 whitespace-nowrap @max-xl:items-end">
                    {n.submittedAt ? <StateLabel text={w.done} tone="ok" /> : <StateLabel text={w.draft} tone="warning" />}
                    <span className="text-sm text-secondary">{n.submittedAt ? w.submittedWhen(f.dayTime(n.submittedAt, list.today)) : w.saved(f.dayTime(n.savedAt, list.today))}</span>
                  </div>
                </td>
                <RowOpen />
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}
