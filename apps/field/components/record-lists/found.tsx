"use client";

import type { MyServiceLogs, ServiceLogListSearch, TeamNoteQuery, TeamNotes, TeamNoteSearch } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { LogsTable } from "@/components/service-logs/logs-table";
import { findRecordLogs, findRecordNotes } from "./actions";
import type { RecordScope } from "./data";
import { RecordNotesTable } from "./notes-table";

/** The logs the page drew, or the ones that hold the words typed in the search bar. */
export function FoundLogs({ scope, filters, children }: { scope: RecordScope; filters: Omit<ServiceLogListSearch, "q">; children: React.ReactNode }) {
  const w = listPageWords(useWords().lang).record;
  const asked: Omit<ServiceLogListSearch, "q"> = { ...filters, [scope.of]: scope.id };
  return (
    <FoundList filters={asked} find={findRecordLogs} words={{ searching: w.searching, none: w.noLogMatch, noneText: w.noMatchText, found: w.foundLogs }} show={(list: MyServiceLogs) => <LogsTable list={list} record={scope.of} />}>
      {children}
    </FoundList>
  );
}

export function FoundNotes({ scope, filters, children }: { scope: RecordScope; filters: TeamNoteQuery; children: React.ReactNode }) {
  const w = listPageWords(useWords().lang).record;
  const asked: Omit<TeamNoteSearch, "q"> = { ...filters, ...scope };
  return (
    <FoundList filters={asked} find={findRecordNotes} words={{ searching: w.searching, none: w.noNoteMatch, noneText: w.noMatchText, found: w.foundNotes }} show={(list: TeamNotes) => <RecordNotesTable of={scope.of} items={list.items} />}>
      {children}
    </FoundList>
  );
}
