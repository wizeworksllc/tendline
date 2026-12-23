"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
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
import { CLIENT_FILTERS } from "@tendline/contracts";
import { ListToolbar } from "@tendline/ui/list-toolbar";
import { Download, SlidersHorizontal, X } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { useClientSearch } from "./client-search";

type Center = { id: string; label: string };
type Bcba = { id: string; name: string };
type Choice = { value: string; label: string; count: number };

/**
 * CLIENT-01, D-131: the row above the list. The filters sit at the start: Status first (it starts on Active),
 * Show beside it on a wide screen, then one Filters button for Regional Center, BCBA and sort (with the count
 * of those on), then "Clear filters" once any filter is off its start. The search box and the Table/Cards
 * switch sit at the end. So the row has the same parts at every width and never wraps on a laptop.
 * Every choice but the search lives in the address, so a filtered list can be shared; the search words
 * never do, because a client's name in a URL is PHI.
 *
 * The Filters panel comes in from the right; on a phone it is a sheet from the bottom that also holds Show,
 * Clear filters and Export, and the search goes under the row, so the first client shows without scrolling.
 *
 * bcbas: every BCBA, for someone who sees every client; mine: the reader is a BCBA, so "My caseload" is offered.
 * With neither, there is no BCBA picker. shows: the Show choices with their counts, empty when they mean nothing.
 */
export function ClientToolbar({
  statuses,
  shows,
  centers,
  bcbas,
  mine,
  exportHref,
  view,
}: {
  statuses: Choice[];
  shows: Choice[];
  centers: Center[];
  bcbas: Bcba[];
  mine: boolean;
  exportHref: string | null;
  /** The Table and Cards switch, which the page builds with its links. */
  view: React.ReactNode;
}) {
  const { t } = useWords();
  const w = t.clients.list;
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useClientSearch();
  const statusId = useId();
  const off = CLIENT_FILTERS.filter((k) => params.get(k)).length;
  // The panel's own filters: the count on its button.
  const inSheet = ["rc", "bcba"].filter((k) => params.get(k)).length;
  const side = useSide();

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(next.size ? `/individuals?${next}` : "/individuals", { scroll: false });
  };
  const clear = () => go(Object.fromEntries(CLIENT_FILTERS.map((k) => [k, ""])));
  const pickers = { shows, centers, bcbas, mine, value: (k: string) => params.get(k) ?? "", go };

  return (
    <ListToolbar
      start={
        <div role="group" aria-label={w.filters} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label htmlFor={statusId} className="sr-only">{w.statusTabs}</label>
          <NativeSelect
            id={statusId}
            value={params.get("status") ?? "active"}
            // A new status starts its Show filter again: its counts are another status's.
            onChange={(e) => go({ status: e.target.value === "active" ? "" : e.target.value, attention: "" })}
            className="w-auto max-sm:min-w-0 max-sm:flex-1"
          >
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>{w.withCount(s.label, s.count)}</option>
            ))}
          </NativeSelect>
          <span className="max-xl:hidden xl:contents">
            <Pickers {...pickers} only="show" />
          </span>
          <Drawer>
            <DrawerTrigger>
              <Button className="flex-none" aria-label={inSheet ? `${w.filters}, ${w.filtersActive(inSheet)}` : undefined}>
                <SlidersHorizontal aria-hidden />
                {w.filters}
                {inSheet > 0 && (
                  <Badge size="sm" color="primary" aria-hidden>
                    {inSheet}
                  </Badge>
                )}
              </Button>
            </DrawerTrigger>
            <DrawerContent side={side}>
              <DrawerHeader sticky>
                <DrawerTitle>{w.filtersTitle}</DrawerTitle>
                <DrawerClose>
                  <Button variant="ghost" shape="square" size="sm" aria-label={w.done}>
                    <X aria-hidden />
                  </Button>
                </DrawerClose>
              </DrawerHeader>
              <div className="flex flex-col gap-3 py-2">
                <span className="contents xl:hidden">
                  <Pickers {...pickers} only="show" stacked />
                </span>
                <Pickers {...pickers} only="panel" stacked />
              </div>
              <DrawerFooter sticky>
                {off > 0 && (
                  <Button variant="link" onClick={clear}>
                    {w.clearFilters}
                  </Button>
                )}
                {exportHref && (
                  // The filters on screen, never search words: a name in a URL is PHI. Beside the title on a laptop.
                  <a href={exportHref} className="btn sm:hidden" download>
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
          {off > 0 && (
            <Button variant="link" onClick={clear} className="max-sm:hidden">
              {w.clearFilters}
            </Button>
          )}
        </div>
      }
    >
      <SearchInput aria-label={w.searchLabel} placeholder={w.searchLabel} value={q} onValueChange={setQ} className="min-w-0 flex-1 sm:w-72 sm:flex-none" />
      {view}
    </ListToolbar>
  );
}

/** The Drawer's side: from the right on a laptop, a sheet from the bottom on a phone (under 640 px). */
function useSide(): "right" | "bottom" {
  const [side, setSide] = useState<"right" | "bottom">("bottom");
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 40rem)");
    const pick = () => setSide(wide.matches ? "right" : "bottom");
    pick();
    wide.addEventListener("change", pick);
    return () => wide.removeEventListener("change", pick);
  }, []);
  return side;
}

/** Show, or center, BCBA and sort: in the row after Status, or one under another in the Filters panel. */
function Pickers({
  shows,
  centers,
  bcbas,
  mine,
  value,
  go,
  stacked,
  only,
}: {
  shows: Choice[];
  centers: Center[];
  bcbas: Bcba[];
  mine: boolean;
  value: (k: string) => string;
  go: (changes: Record<string, string>) => void;
  stacked?: boolean;
  /** show: the Show picker alone; panel: center, BCBA and sort. */
  only: "show" | "panel";
}) {
  const { t } = useWords();
  const w = t.clients.list;
  const showId = useId();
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
      {only === "show" && shows.length > 0 &&
        field(
          showId,
          w.show,
          <NativeSelect id={showId} value={value("attention")} onChange={(e) => go({ attention: e.target.value })} className={select}>
            {shows.map((s) => (
              <option key={s.value} value={s.value}>{w.withCount(s.label, s.count)}</option>
            ))}
          </NativeSelect>,
        )}
      {only === "panel" && field(
        centerId,
        t.clients.field.regionalCenter,
        <NativeSelect id={centerId} value={value("rc")} onChange={(e) => go({ rc: e.target.value })} className={select}>
          <option value="">{w.allCenters}</option>
          {centers.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </NativeSelect>,
      )}
      {only === "panel" && (mine || bcbas.length > 0) &&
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
      {only === "panel" && field(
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
