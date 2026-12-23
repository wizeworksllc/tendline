"use client";

import { createContext, use, useEffect, useState, useTransition } from "react";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { StaffList, StaffListQuery } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { findStaff } from "./search-actions";
import { StaffCards } from "./staff-cards";
import { StaffTable } from "./staff-table";

// The search box sits in the row above the list and the list sits below, so they share the words typed.
// The words stay out of the address (D-131): a person's name does not go in a URL.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function StaffSearchProvider({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

export const useStaffSearch = () => use(SearchContext);

/**
 * STAFF-01: the list the page rendered, or, once something is typed, the people who match it under the same
 * filters, in the same view (D-131).
 */
export function StaffResults({ filters, cards, children }: { filters: StaffListQuery; cards: boolean; children: React.ReactNode }) {
  const { lang, t } = useWords();
  const w = t.visits.staff;
  const [q] = useStaffSearch();
  const words = q.trim();
  const [found, setFound] = useState<{ words: string; list: StaffList } | null>(null);
  const [pending, start] = useTransition();
  const key = JSON.stringify(filters);

  // Search after a short pause in typing.
  useEffect(() => {
    if (!words) return;
    const timer = setTimeout(() => {
      start(async () => {
        const list = await findStaff({ ...(JSON.parse(key) as StaffListQuery), q: words });
        setFound({ words, list });
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [words, key]);

  if (!words) return children;
  // Keep the last results on screen while the next search runs, so the list does not jump.
  const list = found?.list ?? null;
  const current = found?.words === words;
  return (
    <div aria-busy={pending || !current} className="flex flex-col gap-3">
      <p role="status" className="text-sm text-secondary">
        {!list || !current ? w.searching : list.total === 0 ? w.noMatchLine : w.matchLine(list.total, list.items.length)}
      </p>
      {list && list.items.length > 0 &&
        (cards ? <StaffCards people={list.items} month={list.month} lang={lang} /> : <StaffTable people={list.items} month={list.month} lang={lang} />)}
      {list && list.items.length === 0 && (
        <Card>
          <CardBody>
            <EmptyState size="sm" title={w.nobodyMatches} description={w.checkSpelling} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
