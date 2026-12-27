"use client";

import type { ClientListQuery } from "@tendline/contracts";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { ClientCards } from "./client-cards";
import { ClientsTable } from "./clients-table";
import { findClients } from "./search-actions";

/** CLIENT-01: the individuals the page drew, or the ones a name or UCI typed in the search bar finds. */
export function ClientResults({ filters, flagMissing, cards, children }: { filters: ClientListQuery; flagMissing: boolean; cards: boolean; children: React.ReactNode }) {
  const { lang, t } = useWords();
  const w = t.clients.list;
  return (
    <FoundList
      filters={filters}
      find={findClients}
      words={{ searching: w.searching, none: w.noMatch, noneText: w.noMatchText, found: w.matchLine }}
      show={(list) => (cards ? <ClientCards clients={list.items} flagMissing={flagMissing} today={list.today} lang={lang} /> : <ClientsTable clients={list.items} flagMissing={flagMissing} today={list.today} lang={lang} />)}
    >
      {children}
    </FoundList>
  );
}
