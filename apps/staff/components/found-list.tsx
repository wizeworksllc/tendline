"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { Card, CardBody, EmptyState } from "@wizeworks/silicaui-react";
import { useListSearch } from "@tendline/ui/list-rows";
import { ListFoot } from "./list-parts";

interface Found {
  total: number;
  page: number;
}

/**
 * D-131, D-159: a list whose search bar asks the API: the rows the page drew, or, once words are typed, the ones that
 * match them under the same filters, in the same order and view, with their own pages. The words go in a request's
 * body, never in an address. filters: what the page asked the API for. foot: `ListFoot` is drawn here for what was found.
 */
export function FoundList<F extends { page?: string }, L extends Found>({
  filters,
  find,
  show,
  words,
  children,
}: {
  filters: F;
  find: (f: F & { q: string }) => Promise<L>;
  show: (list: L) => ReactNode;
  words: { searching: string; none: string; noneText: string; found: (n: number) => string };
  children: ReactNode;
}) {
  const search = useListSearch();
  const typed = search?.words.trim() ?? "";
  const page = search?.page ?? 1;
  const [found, setFound] = useState<{ words: string; list: L } | null>(null);
  const [pending, start] = useTransition();
  const key = JSON.stringify(filters);

  // Search after a short pause in typing.
  useEffect(() => {
    if (!typed) return;
    const wait = setTimeout(() => {
      start(async () => {
        const list = await find({ ...(JSON.parse(key) as F), q: typed, page: String(page) });
        setFound({ words: typed, list });
      });
    }, 250);
    return () => clearTimeout(wait);
  }, [typed, page, key, find]);

  if (!typed) return children;
  // The last results stay on screen while the next search runs, so the list does not jump.
  const list = found?.list ?? null;
  const current = found?.words === typed;
  return (
    <div aria-busy={pending || !current} className="flex flex-col">
      <p role="status" className="px-(--card-edge) py-2 text-sm text-secondary max-sm:px-0">
        {!list || !current ? words.searching : list.total === 0 ? words.none : words.found(list.total)}
      </p>
      {list && list.total > 0 && (
        <>
          {show(list)}
          <ListFoot page={list.page} total={list.total} />
        </>
      )}
      {list && list.total === 0 && (
        <Card>
          <CardBody>
            <EmptyState size="sm" title={words.none} description={words.noneText} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
