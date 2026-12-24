"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, CommandPalette, type CommandItem } from "@wizeworks/silicaui-react";
import type { LucideIcon } from "lucide-react";
import { matches } from "./matches";

// The search palette (PLAT-05, navigation.md §13): Ctrl K, or the search button
// at the top of the sidebar. It jumps to a page, a client or a staff member.

/** A page the palette can jump to: the sidebar's places, then Settings. */
export interface PalettePlace {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** The second line, shown once something is typed. */
  description?: string;
  /** More words that find it, e.g. "rate" for Services. */
  keywords?: string[];
}

/** D-104: a page inside a place, such as a settings page. Found only once something is typed. */
export type PalettePage = PalettePlace;

/** Every word typed must be in the item's words, in any order: "create service" finds "Add service" (D-147). */
export const paletteFilter = (item: CommandItem, query: string) =>
  matches(query, [item.label, item.description ?? "", item.group ?? "", ...(item.keywords ?? [])]);

/** A person the palette can jump to. Built on the server, scoped to the signed-in role. */
export interface PaletteRecord {
  id: string;
  /** The heading it sits under, e.g. "Clients". */
  group: string;
  label: string;
  /** The second line, e.g. "UCI 7000001 · On hold". */
  description?: string;
  /** Initials for the avatar. */
  initials: string;
  /** For a record that is not a person, such as a Regional Center: its icon, in place of the initials. */
  icon?: LucideIcon;
  /** More words that find it, e.g. the UCI. */
  keywords?: string[];
  href: string;
}

export interface SearchPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  places: PalettePlace[];
  /** D-147: things the reader may do, such as "Add service", found by typing and listed first. */
  actions?: { label: string; items: PalettePage[] };
  /** D-104: pages found by typing, under their own heading, e.g. the settings pages under "Settings". */
  pages?: { label: string; items: PalettePage[] };
  /** Runs each time the palette opens, so a client added a minute ago is found. Pass a stable function, such as a server action. */
  loadRecords: () => Promise<PaletteRecord[]>;
  /** Goes to the chosen page (Next's router.push in apps/staff). */
  onGo: (href: string) => void;
  labels: { placeholder: string; empty: string; places: string };
}

export function SearchPalette({ open, onOpenChange, places, actions, pages, loadRecords, onGo, labels }: SearchPaletteProps) {
  const [records, setRecords] = useState<PaletteRecord[]>([]);
  // People show only once something is typed, so the palette opens on a short list
  // of pages, not every client in the agency. The words stay in the browser; they
  // never go to a server or a URL. Silica empties the query each time it opens.
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    let live = true;
    loadRecords()
      .then((r) => live && setRecords(r))
      // slop-ok: search still finds pages when the people list cannot load.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [open, loadRecords]);

  const items = useMemo<CommandItem[]>(() => {
    const typing = query.trim() !== "";
    const row = (kind: string, group: string) => (p: PalettePlace): CommandItem => {
      const Icon = p.icon;
      return {
        id: `${kind}:${p.id}`,
        label: p.label,
        group,
        ...(typing && p.description ? { description: p.description } : {}),
        ...(p.keywords ? { keywords: p.keywords } : {}),
        icon: <Icon aria-hidden />,
        onSelect: () => onGo(p.href),
      };
    };
    const placeItems = places.map(row("place", labels.places));
    if (!typing) return placeItems;
    const actionItems = actions ? actions.items.map(row("action", actions.label)) : [];
    const pageItems = pages ? pages.items.map(row("page", pages.label)) : [];
    const people = records.map(
      (r): CommandItem => ({
        id: `${r.group}:${r.id}`,
        label: r.label,
        group: r.group,
        ...(r.description ? { description: r.description } : {}),
        ...(r.keywords ? { keywords: r.keywords } : {}),
        icon: r.icon ? (
          <r.icon aria-hidden />
        ) : (
          <Avatar size="xs" aria-hidden>
            {r.initials}
          </Avatar>
        ),
        onSelect: () => onGo(r.href),
      }),
    );
    return [...actionItems, ...placeItems, ...pageItems, ...people];
  }, [places, actions, pages, records, query, labels.places, onGo]);

  return (
    <CommandPalette
      items={items}
      open={open}
      onOpenChange={onOpenChange}
      query={query}
      onQueryChange={setQuery}
      filter={paletteFilter}
      label={labels.placeholder}
      inputLabel={labels.placeholder}
      placeholder={labels.placeholder}
      emptyMessage={labels.empty}
    />
  );
}
