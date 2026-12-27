"use client";

import type { StaffListQuery } from "@tendline/contracts";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { findStaff } from "./search-actions";
import { StaffCards } from "./staff-cards";
import { StaffTable } from "./staff-table";

/** STAFF-01: the people the page drew, or the ones a name or email typed in the search bar finds. */
export function StaffResults({ filters, cards, children }: { filters: StaffListQuery; cards: boolean; children: React.ReactNode }) {
  const { lang, t } = useWords();
  const w = t.visits.staff;
  return (
    <FoundList
      filters={filters}
      find={findStaff}
      words={{ searching: w.searching, none: w.nobodyMatches, noneText: w.checkSpelling, found: w.matchLine }}
      show={(list) => (cards ? <StaffCards people={list.items} month={list.month} lang={lang} /> : <StaffTable people={list.items} month={list.month} lang={lang} />)}
    >
      {children}
    </FoundList>
  );
}
