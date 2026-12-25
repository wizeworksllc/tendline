"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState } from "react";
import { Card, EmptyState, SearchInput, Table } from "@wizeworks/silicaui-react";
import { MY_NOTE_FILTERS, type MyNoteFilter, type MyNoteRow, type MyNotes } from "@tendline/contracts";
import { ChevronRight } from "@tendline/ui/icons";
import { IndexFilters } from "@/components/index-filters";
import { useWords } from "@/components/lang";
import { PersonAvatar } from "@/components/person-avatar";
import { StateLabel } from "@/components/state-label";
import { clientName } from "@/lib/format";
import { findMyNotes } from "./actions";

/** How long typing has to pause before the search is asked. */
const SEARCH_AFTER_MS = 300;

// The search box is in the card's toolbar and the table under it, so they share the words typed.
// The words stay in the browser: an individual's name never goes into the address or a log.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);
export function NoteSearch({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

/** D-131: the top of the list's card: which notes, with their counts, and the search. */
export function NoteFilters({ counts }: { counts: MyNotes["counts"] }) {
  const { t } = useWords();
  const w = t.notes;
  const [q, setQ] = use(SearchContext);
  return (
    <IndexFilters
      path="/notes"
      title={w.filtersTitle}
      filters={[{ key: "status", label: w.shown, place: "row", start: "all", resets: ["page"], options: MY_NOTE_FILTERS.map((x) => ({ value: x, label: w.filter[x], count: counts[x] })) }]}
    >
      <SearchInput aria-label={w.find} placeholder={w.find} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
    </IndexFilters>
  );
}

/** A draft opens to write, a visit's from its visit; a submitted note opens in the side panel. */
const hrefOf = (n: MyNoteRow) => (n.visitId && !n.submittedAt ? `/visits/${n.visitId}/note` : n.submittedAt ? `/notes/${n.id}` : `/notes/${n.id}/edit`);

type Found = { q: string; list: MyNotes | null };

/** The list comes a page at a time, so the search asks the API and looks through every note. */
function useFound(q: string, status: MyNoteFilter): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  const words = q.trim();
  useEffect(() => {
    if (!words) return;
    let current = true;
    const timer = setTimeout(() => {
      findMyNotes({ q: words, status }).then(
        (list) => current && setFound({ q: words, list }),
        () => current && setFound({ q: words, list: null }),
      );
    }, SEARCH_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [words, status]);
  return found?.q === words ? found : null;
}

/** VISIT-24, D-151: the person's notes, the same table as Service logs: who, when, the service, and where it stands. In a narrow space each row is a card. */
export function NotesTable({ list, status }: { list: MyNotes; status: MyNoteFilter }) {
  const { t, f } = useWords();
  const w = t.notes;
  const [q] = use(SearchContext);
  const searching = q.trim() !== "";
  const found = useFound(q, status);
  const shown = searching ? (found?.list?.items ?? []) : list.items;

  if (searching && !found?.list) {
    return (
      <Card>
        <EmptyState size="sm" role="status" title={found ? w.searchFailed : w.searching} />
      </Card>
    );
  }
  if (!shown.length) {
    return (
      <Card>
        <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
      </Card>
    );
  }
  return (
    <Card>
      <Table size="sm" stack="xl">
        <thead>
          <tr>
            <th scope="col">{w.individual}</th>
            <th scope="col">{w.when}</th>
            <th scope="col">{w.service}</th>
            <th scope="col">{w.state}</th>
            <th className="@max-xl:hidden"><span className="sr-only">{w.openNote}</span></th>
          </tr>
        </thead>
        <tbody>
          {shown.map((n) => {
            const name = clientName(n.client);
            return (
              <tr key={n.id} className="row-link-host @max-xl:pe-10">
                <th scope="row" className="font-normal @max-xl:self-start @max-xl:flex-1 @max-xl:basis-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <PersonAvatar name={name} size="sm" label={false} className="flex-none @max-xl:hidden" />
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
                <td className="w-8 @max-xl:absolute @max-xl:end-4 @max-xl:top-1/2 @max-xl:-translate-y-1/2">
                  <ChevronRight aria-hidden className="size-4 text-secondary" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {searching && found?.list && found.list.total > shown.length && <p className="px-(--card-edge) py-4 text-sm text-secondary">{w.firstMatches(shown.length, found.list.total)}</p>}
    </Card>
  );
}
