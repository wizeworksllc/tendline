"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import {
  Badge,
  Button,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Label,
  NativeSelect,
  SearchInput,
} from "@wizeworks/silicaui-react";
import { Download, SlidersHorizontal, X } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { useClientSearch } from "./client-search";

type Center = { id: string; label: string };
type Bcba = { id: string; name: string };

/**
 * Search by name or UCI, filter by Regional Center and BCBA, and sort. The
 * Regional Center, BCBA and sort live in the address, so a filtered list can be
 * shared; the search words never do, because a client's name in a URL is PHI.
 * bcbas: every BCBA, for someone who sees every client; mine: the reader is a
 * BCBA, so "My caseload" is offered. With neither, there is no BCBA picker.
 *
 * From 640 px the pickers sit beside the search. On a phone they sit behind one
 * Filters button (a bottom sheet, with the count of filters on and Export), so
 * the first client shows without scrolling (CLIENT-01, page review S08).
 */
export function ClientFiltersBar({ centers, bcbas, mine, exportHref }: { centers: Center[]; bcbas: Bcba[]; mine: boolean; exportHref: string | null }) {
  const { t } = useWords();
  const w = t.clients.list;
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useClientSearch();
  const on = ["rc", "bcba"].filter((k) => params.get(k)).length;

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(next.size ? `/individuals?${next}` : "/individuals", { scroll: false });
  };
  const pickers = { centers, bcbas, mine, value: (k: string) => params.get(k) ?? "", go };

  return (
    <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
      <SearchInput
        aria-label={w.searchLabel}
        placeholder={w.searchLabel}
        value={q}
        onValueChange={setQ}
        className="min-w-0 flex-1 sm:w-72 sm:flex-none"
      />
      <div className="contents max-sm:hidden">
        <Pickers {...pickers} />
      </div>
      <Drawer>
        <DrawerTrigger>
          <Button className="flex-none sm:hidden" aria-label={on ? `${w.filters}, ${w.filtersActive(on)}` : undefined}>
            <SlidersHorizontal aria-hidden />
            {w.filters}
            {on > 0 && (
              <Badge size="sm" color="primary" aria-hidden>
                {on}
              </Badge>
            )}
          </Button>
        </DrawerTrigger>
        <DrawerContent side="bottom">
          <DrawerHeader sticky>
            <DrawerTitle>{w.filtersTitle}</DrawerTitle>
            <DrawerClose>
              <Button variant="ghost" shape="square" size="sm" aria-label={w.done}>
                <X aria-hidden />
              </Button>
            </DrawerClose>
          </DrawerHeader>
          <div className="flex flex-col gap-3 py-2">
            <Pickers {...pickers} stacked />
          </div>
          <DrawerFooter sticky>
            {exportHref && (
              // The filters on screen, never search words: a name in a URL is PHI.
              <a href={exportHref} className="btn" download>
                <Download aria-hidden />
                {w.exportList}
              </a>
            )}
            <DrawerClose>
              <Button color="primary">{w.done}</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

/** The center, BCBA and sort pickers: in a row beside the search, or one under another in the phone sheet. */
function Pickers({
  centers,
  bcbas,
  mine,
  value,
  go,
  stacked,
}: {
  centers: Center[];
  bcbas: Bcba[];
  mine: boolean;
  value: (k: string) => string;
  go: (changes: Record<string, string>) => void;
  stacked?: boolean;
}) {
  const { t } = useWords();
  const w = t.clients.list;
  const centerId = useId();
  const sortId = useId();
  const bcbaId = useId();
  // In the sheet each picker has its label on show, as in a form; in the row the first option names it.
  const select = stacked ? "w-full" : "w-auto";
  const field = (id: string, text: string, control: React.ReactNode) =>
    stacked ? (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{text}</Label>
        {control}
      </div>
    ) : (
      <>
        <label htmlFor={id} className="sr-only">{text}</label>
        {control}
      </>
    );

  return (
    <>
      {field(
        centerId,
        t.clients.field.regionalCenter,
        <NativeSelect id={centerId} value={value("rc")} onChange={(e) => go({ rc: e.target.value })} className={select}>
          <option value="">{w.allCenters}</option>
          {centers.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </NativeSelect>,
      )}
      {(mine || bcbas.length > 0) &&
        field(
          bcbaId,
          w.bcbaFilter,
          <NativeSelect id={bcbaId} value={value("bcba")} onChange={(e) => go({ bcba: e.target.value })} className={select}>
            <option value="">{w.allBcbas}</option>
            {mine && <option value="me">{w.myCaseload}</option>}
            {bcbas.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>,
        )}
      {field(
        sortId,
        w.sort,
        <NativeSelect id={sortId} value={value("sort")} onChange={(e) => go({ sort: e.target.value })} className={select}>
          <option value="">{w.byName}</option>
          <option value="ending">{w.byEnd}</option>
        </NativeSelect>,
      )}
    </>
  );
}
