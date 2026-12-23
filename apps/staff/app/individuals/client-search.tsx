"use client";

import { createContext, use, useEffect, useState, useTransition } from "react";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import type { ClientList, ClientListQuery } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { ClientCards } from "./client-cards";
import { ClientsTable } from "./clients-table";
import { findClients } from "./search-actions";

// The search box sits in the row above the list and the list sits below, so they share the words typed.
// The words stay out of the address: a client's name in a URL is PHI.
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function ClientSearchProvider({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

export const useClientSearch = () => use(SearchContext);

/**
 * The list the page rendered, or, once something is typed, the clients that
 * match it under the same filters, in the same view (D-131).
 */
export function ClientResults({ filters, flagMissing, cards, children }: { filters: ClientListQuery; flagMissing: boolean; cards: boolean; children: React.ReactNode }) {
  const { lang, t } = useWords();
  const w = t.clients.list;
  const [q] = useClientSearch();
  const words = q.trim();
  const [found, setFound] = useState<{ words: string; list: ClientList } | null>(null);
  const [pending, start] = useTransition();
  const key = JSON.stringify(filters);

  // Search after a short pause in typing.
  useEffect(() => {
    if (!words) return;
    const t = setTimeout(() => {
      start(async () => {
        // Results always start from the top of the list, so the page number is left out.
        const rest = JSON.parse(key) as ClientListQuery;
        delete rest.page;
        const list = await findClients({ ...rest, q: words });
        setFound({ words, list });
      });
    }, 250);
    return () => clearTimeout(t);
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
        (cards ? (
          <ClientCards clients={list.items} flagMissing={flagMissing} today={list.today} lang={lang} />
        ) : (
          <ClientsTable clients={list.items} flagMissing={flagMissing} today={list.today} lang={lang} />
        ))}
      {list && list.items.length === 0 && (
        <Card>
          <CardBody>
            <EmptyState size="sm" title={w.noMatch} description={w.noMatchText} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
