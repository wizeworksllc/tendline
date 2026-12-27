"use client";

import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { listSize } from "@tendline/contracts";
import type { ListPageWords } from "@tendline/i18n";
import { ListFoot, type ListPlace } from "./list-page";

interface Search {
  words: string;
  set: (words: string) => void;
  /** The page of what the words found. It is kept here: the address has the page of the whole list. */
  page: number;
  turn: (page: number) => void;
}
const SearchContext = createContext<Search | null>(null);

/**
 * D-131, D-159: around a list page whose search bar finds rows. The bar and the rows share the words typed through it.
 * They never reach the address: a person's name does not go in a URL.
 */
export function ListSearch({ children }: { children: ReactNode }) {
  const [now, setNow] = useState({ words: "", page: 1 });
  const value = useMemo<Search>(() => ({ ...now, set: (words) => setNow({ words, page: 1 }), turn: (page) => setNow((x) => ({ ...x, page })) }), [now]);
  return <SearchContext value={value}>{children}</SearchContext>;
}
export const useListSearch = () => use(SearchContext);

/** Every word typed is somewhere in the text, in any case and with or without its accents. Nothing typed matches every row. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
export function rowMatches(text: string, q: string): boolean {
  const s = plain(text);
  return plain(q).trim().split(/\s+/).filter(Boolean).every((w) => s.includes(w));
}

/** The page a foot's link goes to. */
export const pageIn = (href: string) => Number(new URLSearchParams(href.split("?")[1]).get("page") ?? 1);

const ShownContext = createContext<Set<string> | null>(null);

/**
 * D-159: a list the page loads whole, in its order: it shows one page of the rows that hold the words typed, with the
 * foot under them, or `empty` once none does. Each row is in a `RowShown` with its id. rows: the ids in order, each
 * with the text the search reads.
 */
export function ListRows({ rows, empty, at, turn, words, children }: { rows: { id: string; text: string }[]; empty: ReactNode; at: ListPlace; turn: (href: string) => void; words: ListPageWords["list"]; children: ReactNode }) {
  const search = useListSearch();
  const q = search?.words.trim() ?? "";
  const found = q ? rows.filter((r) => rowMatches(r.text, q)) : rows;
  const size = listSize(at.params.get("size"));
  const asked = q ? search!.page : Number.parseInt(at.params.get("page") ?? "1", 10) || 1;
  const page = Math.min(Math.max(1, asked), Math.max(1, Math.ceil(found.length / size)));
  const shown = new Set(found.slice((page - 1) * size, page * size).map((r) => r.id));
  if (!found.length) return empty;
  return (
    <ShownContext value={shown}>
      {children}
      <ListFoot page={page} total={found.length} at={at} turn={q ? (href) => search!.turn(pageIn(href)) : turn} words={words} />
    </ShownContext>
  );
}

/** One row or card of a `ListRows`, there while its page is open. */
export function RowShown({ id, children }: { id: string; children: ReactNode }) {
  const shown = use(ShownContext);
  return !shown || shown.has(id) ? children : null;
}
