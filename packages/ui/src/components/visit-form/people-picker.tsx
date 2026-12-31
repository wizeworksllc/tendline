"use client";

import { useState } from "react";
import { Button, Input, Popover, PopoverContent, PopoverTrigger, SelectionList } from "@wizeworks/silicaui-react";
import { visitFormWords, type Lang } from "@tendline/i18n";
import { ChevronDown, UserPlus } from "../../icons";

export interface Pickable {
  id: string;
  /** "Last, First", as lists of individuals sort. */
  name: string;
  uci: string | null;
}

/**
 * VISIT-38 (D-180): pick everyone for a day at once. Tick people in the list; they join the day in the order they are
 * ticked. The list holds only people with an open authorization on the service. `locked`: in the day and started.
 */
export function PeoplePicker({ lang, people, value, locked, onChange, disabled, labelledBy }: { lang: Lang; people: readonly Pickable[]; value: readonly string[]; locked: readonly string[]; onChange: (ids: string[]) => void; disabled: boolean; labelledBy: string }) {
  const w = visitFormWords(lang);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase(lang);
  const shown = q ? people.filter((p) => p.name.toLocaleLowerCase(lang).includes(q) || (p.uci ?? "").includes(q)) : people;
  const shownIds = new Set(shown.map((p) => p.id));
  return (
    <Popover open={open} onOpenChange={(next: boolean) => { setOpen(next); if (!next) setQuery(""); }}>
      <PopoverTrigger>
        <Button type="button" disabled={disabled} aria-labelledby={labelledBy} className="w-full justify-start max-sm:min-h-11">
          <UserPlus aria-hidden />
          {w.addIndividuals}
          <ChevronDown aria-hidden className="ms-auto" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-0 p-0">
        <div className="border-b border-base-300 p-3">
          <Input type="search" value={query} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)} placeholder={w.addHint} aria-label={w.addHint} autoComplete="off" className="w-full" />
        </div>
        {shown.length ? (
          <SelectionList
            multiple
            aria-labelledby={labelledBy}
            items={shown.map((p) => ({ id: p.id, label: p.name, ...(p.uci ? { description: `UCI ${p.uci}` } : {}), disabled: locked.includes(p.id) }))}
            value={value.filter((x) => shownIds.has(x))}
            // A search hides some people; the ones it hides stay picked.
            onValueChange={(next: string[]) => onChange([...value.filter((x) => !shownIds.has(x) || next.includes(x)), ...next.filter((x) => !value.includes(x))])}
            className="max-h-80 overflow-y-auto"
          />
        ) : (
          <p className="p-4 text-sm text-secondary">{people.length ? w.noMatch : w.noneAuthorized}</p>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-base-300 bg-base-200 px-3 py-2.5">
          <span className="text-sm font-semibold">{w.picked(value.length)}</span>
          <Button type="button" color="primary" size="sm" onClick={() => setOpen(false)}>{w.done}</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
