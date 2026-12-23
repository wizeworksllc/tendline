"use client";

import { createContext, use, useState } from "react";
import { SearchInput } from "@wizeworks/silicaui-react";
import { rowMatches } from "@/lib/row-search";

/**
 * D-131: the search of a list the page loads whole (the directory, Settings › Users, Regional Centers). The
 * box sits in the toolbar and the rows below it, so they share the words typed through this provider. The
 * words filter the rows in the browser and never reach the address: a person's name does not go in a URL.
 */
const SearchContext = createContext<[string, (q: string) => void]>(["", () => {}]);

export function RowSearchProvider({ children }: { children: React.ReactNode }) {
  const state = useState("");
  return <SearchContext value={state}>{children}</SearchContext>;
}

/** The search box, as wide as every list's (18rem), full width on a phone. */
export function RowSearchBox({ label }: { label: string }) {
  const [q, setQ] = use(SearchContext);
  return <SearchInput aria-label={label} placeholder={label} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />;
}

/** One row or card, shown while it holds the words typed. `text` is what the search reads: a name, a title, an email. */
export function RowMatch({ text, children }: { text: string; children: React.ReactNode }) {
  const [q] = use(SearchContext);
  return rowMatches(text, q) ? children : null;
}

/** The list, or `empty` once the words typed match none of `texts`. */
export function RowResults({ texts, empty, children }: { texts: string[]; empty: React.ReactNode; children: React.ReactNode }) {
  const [q] = use(SearchContext);
  return texts.some((t) => rowMatches(t, q)) ? children : empty;
}
