"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { Search } from "@tendline/ui/icons";

const SearchContext = createContext<{ open: boolean; setOpen: (open: boolean) => void; label: string } | null>(null);

/** Whether the search palette is open, shared by the sidebar, the More sheet and a page's top bar. */
export function SearchProvider({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(() => ({ open, setOpen, label }), [open, label]);
  return <SearchContext value={value}>{children}</SearchContext>;
}

export function useSearch() {
  const search = useContext(SearchContext);
  if (!search) throw new Error("useSearch needs a SearchProvider above it");
  return search;
}

/** PLAT-05: search from a main screen's top bar under 1024 px. From there the sidebar has the search button. */
export function SearchButton() {
  const search = useContext(SearchContext);
  if (!search) return null;
  return (
    <Button variant="ghost" shape="square" aria-label={search.label} onClick={() => search.setOpen(true)} className="lg:hidden">
      <Search aria-hidden />
    </Button>
  );
}
