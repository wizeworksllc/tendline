"use client";

import type { ApprovalList, ApprovalListQuery, ApprovalView, NoteScope, ServiceLogListSearch, ServiceLogScope, TeamNoteQuery, TeamNotes, TeamNoteSearch } from "@tendline/contracts";
import { listPageWords } from "@tendline/i18n";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { findRecordLogs, findRecordNotes } from "./actions";
import { RecordLogsTable } from "./logs-table";
import { RecordNotesTable } from "./notes-table";

/** The logs the page drew, or the ones that hold the words typed in the search bar. */
export function FoundLogs({ scope, filters, view, children }: { scope: ServiceLogScope; filters: ApprovalListQuery; view: ApprovalView; children: React.ReactNode }) {
  const w = listPageWords(useWords().lang).record;
  const asked: Omit<ServiceLogListSearch, "q"> = { ...filters, view, [scope.of]: scope.id };
  return (
    <FoundList filters={asked} find={findRecordLogs} words={{ searching: w.searching, none: w.noLogMatch, noneText: w.noMatchText, found: w.foundLogs }} show={(list: ApprovalList) => <RecordLogsTable of={scope.of} items={list.items} view={view} />}>
      {children}
    </FoundList>
  );
}

export function FoundNotes({ scope, filters, children }: { scope: NoteScope; filters: TeamNoteQuery; children: React.ReactNode }) {
  const w = listPageWords(useWords().lang).record;
  const asked: Omit<TeamNoteSearch, "q"> = { ...filters, ...scope };
  return (
    <FoundList filters={asked} find={findRecordNotes} words={{ searching: w.searching, none: w.noNoteMatch, noneText: w.noMatchText, found: w.foundNotes }} show={(list: TeamNotes) => <RecordNotesTable scope={scope} items={list.items} />}>
      {children}
    </FoundList>
  );
}
