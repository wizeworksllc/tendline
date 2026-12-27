"use client";

import type { AuditLogQuery } from "@tendline/contracts";
import { FoundList } from "@/components/found-list";
import { useWords } from "@/components/lang";
import { findEntries } from "./actions";
import { AuditTable } from "./audit-table";

/** PLAT-03: the entries the page drew, or the ones the words typed in the search bar find. */
export function AuditResults({ filters, children }: { filters: Record<string, string>; children: React.ReactNode }) {
  const w = useWords().t.settings.audit;
  return (
    <FoundList<AuditLogQuery, Awaited<ReturnType<typeof findEntries>>>
      filters={filters}
      find={findEntries}
      words={{ searching: w.searching, none: w.noEntries, noneText: w.noMatchText, found: w.found }}
      show={(log) => <AuditTable log={log} filters={filters} />}
    >
      {children}
    </FoundList>
  );
}
