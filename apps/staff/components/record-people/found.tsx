"use client";

import type { ClientList, ClientSearch } from "@tendline/contracts";
import { findClients } from "@/app/individuals/search-actions";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { RecordPeopleTable, type PeopleOf } from "./people-table";

/** The individuals the page drew, or the ones a name or UCI typed in the search bar finds. */
export function FoundPeople({ of, filters, children }: { of: PeopleOf; filters: Omit<ClientSearch, "q">; children: React.ReactNode }) {
  const w = useWords().t.clients.list;
  return (
    <FoundList
      filters={filters}
      find={findClients}
      words={{ searching: w.searching, none: w.noMatch, noneText: w.noMatchText, found: w.matchLine }}
      show={(list: ClientList) => <RecordPeopleTable of={of} items={list.items} today={list.today} />}
    >
      {children}
    </FoundList>
  );
}
