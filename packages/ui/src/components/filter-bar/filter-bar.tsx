"use client";

import { useEffect, useId, useRef, useState, type ElementType, type KeyboardEvent, type ReactNode } from "react";
import { Button, Drawer, DrawerContent, Input, InputGroup, InputGroupAddon } from "@wizeworks/silicaui-react";
import type { Lang, ListPageWords } from "@tendline/i18n";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Search, SlidersHorizontal, UserRound, X } from "../../icons";
import { useSide } from "../../use-side";
import { DateField } from "../date-field/date-field";
import { SEGMENT } from "./segment";

export interface BarOption {
  value: string;
  label: string;
  count?: number;
  /** Beside it when it is found by typing: what kind of choice it is. */
  detail?: string;
}

/**
 * One filter, kept in the address under `key`. Its first option is always All, which hides nothing (D-139). Any other
 * choice hides rows, so it has a tag, also when the list starts on it (D-159); the tag's X goes to All.
 * start: the option the list starts on, left out of the address. All when there is none.
 * resets: the keys a change here takes off, when their choices depend on this one.
 * menu: which list the page shows (Logs or Usage), not a filter: always in the bar, and Clear leaves it.
 * sort: what the list is sorted by, not a filter: only in the menu, and Clear leaves it (D-155).
 */
export interface BarFilter {
  key: string;
  label: string;
  icon: ElementType;
  options: BarOption[];
  start?: string;
  resets?: string[];
  menu?: boolean;
  sort?: boolean;
}

/** The month of the page, under `month` in the address. `now` is left out of it. all: whether All months can be chosen. */
export interface BarMonth {
  value: string;
  now: string;
  all: boolean;
  /** "December 2026". */
  name: (month: string) => string;
  /** "Dec 2026", for a phone. */
  short: (month: string) => string;
}
export const ALL_MONTHS = "all";
export { SEGMENT } from "./segment";

/**
 * The dates the list shows, when they are not a month: a week, a pay period, or any two days. Plain data, so a page
 * can work it out on the server. Each choice says what it sets in the address.
 */
export interface BarPeriod {
  label: string;
  /** "Dec 20 to 26". */
  value: string;
  /** The same length, one step back or on. Left out where there is none. */
  before?: Record<string, string>;
  after?: Record<string, string>;
  choices: { label: string; changes: Record<string, string>; on?: boolean }[];
  /** Two days picked by hand, set as `from` and `to`. drops: the keys that name the period another way. */
  dates?: { from: string; to: string; min?: string; max?: string; lang: Lang; drops?: string[] };
  /** What Clear sets, when the period is not the one the list starts on. */
  reset?: Record<string, string>;
}

export interface BarPerson {
  id: string;
  name: string;
  detail?: string | undefined;
}

export interface FilterBarProps {
  path: string;
  params: URLSearchParams;
  navigate: (href: string) => void;
  words: ListPageWords["bar"];
  filters: BarFilter[];
  month?: BarMonth;
  /** One-click jobs: what each sets in the address. The filters it does not name stay as they are. */
  quick?: { label: string; changes: Record<string, string> }[];
  /** The person the list is narrowed to, under `client`, and how words find one. The words never go into the address. */
  person?: { chosen: string | null; find: (words: string) => Promise<BarPerson[]> };
  period?: BarPeriod;
  /** The words that narrow the list itself, for a list with its own search (D-159). They stay in the box, never in the address. */
  search?: { words: string; set: (words: string) => void };
  /** What the empty box says. */
  find?: string;
  /** A phone's main button: "Show 38 logs". */
  show: string;
  /** View buttons (Table and Cards), joined on before Filters. */
  children?: ReactNode;
  /** In a phone's menu, under the filters: what has no room beside the page's title (Export). */
  foot?: ReactNode;
}

/** The list's address with these changes. Page 2 of one list is not page 2 of another. */
export function barHref(path: string, params: URLSearchParams, changes: Record<string, string>): string {
  const q = new URLSearchParams(params);
  q.delete("page");
  for (const [k, v] of Object.entries(changes)) {
    if (v) q.set(k, v);
    else q.delete(k);
  }
  return q.size ? `${path}?${q}` : path;
}

const FIND_AFTER_MS = 250;
const MOST_FOUND = 5;
const step = (month: string, by: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7);
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

interface Item {
  id: string;
  label: string;
  run: () => void;
  icon?: ElementType;
  aside?: ReactNode;
  on?: boolean;
  /** It opens the choices of a filter. */
  opens?: boolean;
}
interface Group {
  id: string;
  label: string | null;
  look: "rows" | "chips" | "months";
  items: Item[];
}

/**
 * D-154: the one place to filter a list. The bar holds what is on (each with an X), the month with its arrows, and a
 * box: click it for quick picks and every filter, or type to find a person or a choice. Filters and the view buttons
 * are joined onto its right end, so they extend the bar and never fill it. Where the tags do not fit, they go under
 * it; on a phone the menu fills the screen. Every filter lives in the address, never the words typed (a name is PHI).
 */
export function FilterBar({ path, params, navigate, words: w, filters, month, quick = [], person, period, search, find: findText = person || search ? w.find : w.add, show, children, foot }: FilterBarProps) {
  const id = useId();
  const phone = useSide() === "bottom";
  // null: closed. "": every filter. Otherwise the filter whose choices show.
  const [at, setAt] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const [left, setLeft] = useState(0);
  const [year, setYear] = useState(0);
  const [found, setFound] = useState<{ q: string; people: BarPerson[] | null } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // The box holds the list's own search, except while one filter's choices are open. Its menu follows the words only once they are typed.
  const [typing, setTyping] = useState(false);
  const narrows = !!search && !at;
  const written = narrows ? search.words : q;
  const typed = narrows && !typing ? "" : written.trim();

  // A sort of another list or view means nothing here, so the list has its own first one.
  const value = (f: BarFilter) => {
    const asked = params.get(f.key) || f.start || "";
    return f.sort && !f.options.some((o) => o.value === asked) ? (f.start ?? "") : asked;
  };
  const allOf = (f: BarFilter) => f.options[0]?.value ?? "";
  const isOn = (f: BarFilter) => !f.menu && !f.sort && value(f) !== allOf(f);
  const kept = (f: BarFilter, v: string) => (v === (f.start ?? "") ? "" : v);
  const nameOf = (f: BarFilter) => f.options.find((o) => o.value === value(f))?.label ?? w.all;
  const personOn = !!person && !!params.get("client");
  const anyOn = filters.some(isOn) || personOn || (!!month && month.value !== month.now) || !!period?.reset || !!search?.words;
  const go = (changes: Record<string, string>) => navigate(barHref(path, params, changes));
  const clear = () => {
    search?.set("");
    go({ ...Object.fromEntries(filters.filter((f) => !f.menu && !f.sort).map((f) => [f.key, kept(f, allOf(f))])), ...(month ? { month: "" } : {}), ...(person ? { client: "" } : {}), ...period?.reset });
  };
  const setFilter = (f: BarFilter, v: string) => go({ ...Object.fromEntries((f.resets ?? []).map((k) => [k, ""])), [f.key]: kept(f, v) });
  const setMonth = (m: string) => go({ month: m === month?.now ? "" : m });
  const monthName = (m: string, short = false) => (m === ALL_MONTHS ? w.allMonths : short ? month!.short(m) : month!.name(m));

  const close = () => {
    setAt(null);
    setTyping(false);
    setQ("");
    setActive(-1);
  };
  const openAt = (where: string, from?: HTMLElement | null) => {
    setAt(where);
    setTyping(false);
    setQ("");
    setActive(-1);
    if (month) setYear(Number((month.value === ALL_MONTHS ? month.now : month.value).slice(0, 4)));
    const box = root.current?.getBoundingClientRect();
    const near = (from ?? input.current)?.getBoundingClientRect();
    // The menu starts under what opened it, and never runs past the bar's end.
    if (box && near) setLeft(Math.max(0, Math.min(near.left - box.left, box.width - 464)));
    if (!phone) input.current?.focus();
  };
  /** A choice made: a laptop's menu closes; a phone's goes back to the filters, so more can be set. */
  const done = () => (phone ? (setAt(""), setTyping(false), setQ(""), setActive(-1)) : close());

  useEffect(() => {
    if (at === null || phone) return;
    const away = (e: PointerEvent) => {
      const on = e.target as Element;
      // A calendar opened from the dates floats outside the bar.
      if (!root.current?.contains(on) && !on.closest("[data-base-ui-portal]")) close();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [at, phone]);

  // The newest way to look, so a new one on every render does not ask again.
  const find = useRef(person?.find);
  useEffect(() => {
    find.current = person?.find;
  });
  const asks = at === "" && !!person && typed !== "";
  useEffect(() => {
    if (!asks) return;
    let current = true;
    const timer = setTimeout(() => {
      find.current?.(typed).then(
        (people) => current && setFound({ q: typed, people }),
        () => current && setFound({ q: typed, people: null }),
      );
    }, FIND_AFTER_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [asks, typed]);
  const answer = found?.q === typed ? found : null;

  const choice = (f: BarFilter, o: BarOption, aside: ReactNode = o.count): Item => ({
    id: `${id}-${f.key}-${o.value || "all"}`,
    label: o.label,
    aside,
    on: value(f) === o.value,
    run: () => {
      setFilter(f, o.value);
      done();
    },
  });
  const has = (label: string) => plain(label).includes(plain(typed));

  let groups: Group[];
  const sub = filters.find((f) => f.key === at);
  if (at === "month" && month) {
    const pick = (m: string): Item => ({ id: `${id}-m-${m}`, label: monthName(m), on: month.value === m, run: () => (setMonth(m), done()) });
    const every: Group[] = [
      ...(month.all ? [{ id: "every", label: null, look: "rows" as const, items: [pick(ALL_MONTHS)] }] : []),
      { id: "months", label: String(year), look: "months", items: Array.from({ length: 12 }, (_, i) => pick(`${year}-${String(i + 1).padStart(2, "0")}`)).filter((x) => !typed || has(x.label)) },
    ];
    groups = every.filter((g) => g.items.length && (!typed || g.id === "months"));
  } else if (at === "period" && period) {
    groups = [{ id: "choices", label: null, look: "rows", items: period.choices.filter((c) => !typed || has(c.label)).map((c, i): Item => ({ id: `${id}-d-${i}`, label: c.label, on: !!c.on, run: () => (go(c.changes), done()) })) }];
  } else if (sub) {
    groups = [{ id: "choices", label: null, look: "rows", items: sub.options.filter((o) => !typed || has(o.label)).map((o) => choice(sub, o)) }];
  } else if (typed) {
    const people = (answer?.people ?? []).map((p): Item => ({ id: `${id}-p-${p.id}`, label: p.name, icon: UserRound, aside: p.detail, run: () => (go({ client: p.id }), done()) }));
    groups = [
      { id: "people", label: w.individuals, look: "rows" as const, items: people },
      ...filters.map((f) => ({
        id: f.key,
        label: f.label,
        look: "rows" as const,
        items: f.options.filter((o) => o.value !== allOf(f) && has(o.label)).slice(0, MOST_FOUND).map((o) => ({ ...choice(f, o, o.detail), icon: f.icon })),
      })),
    ].filter((g) => g.items.length);
  } else {
    const opens = (key: string, label: string, icon: ElementType, now: string, on: boolean): Item => ({ id: `${id}-f-${key}`, label, icon, on, opens: true, aside: now, run: () => (setAt(key), setTyping(false), setQ(""), setActive(-1)) });
    const menus = filters.filter((f) => f.menu);
    groups = [
      { id: "quick", label: w.quick, look: "chips" as const, items: quick.map((x, i): Item => ({ id: `${id}-q-${i}`, label: x.label, run: () => (go(x.changes), done()) })) },
      {
        id: "by",
        label: w.by,
        look: "rows" as const,
        items: [
          ...menus.map((f) => opens(f.key, f.label, f.icon, nameOf(f), false)),
          ...(month ? [opens("month", w.month, CalendarDays, monthName(month.value), month.value !== month.now)] : []),
          ...(period ? [opens("period", period.label, CalendarDays, period.value, !!period.reset)] : []),
          ...filters.filter((f) => !f.menu).map((f) => opens(f.key, f.label, f.icon, isOn(f) || f.sort ? nameOf(f) : w.all, isOn(f))),
        ],
      },
    ].filter((g) => g.items.length);
  }
  const items = groups.flatMap((g) => g.items);
  const now = items[active];
  const subName = at === "month" ? w.month : at === "period" ? period?.label : sub?.label;
  // With its own search, words that name no filter just narrow the list: there is nothing to pick.
  const quiet = narrows && typed !== "" && !items.length;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (at === null) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        openAt("");
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!items.length) return;
      const next = e.key === "ArrowDown" ? (active + 1) % items.length : (active <= 0 ? items.length : active) - 1;
      setActive(next);
      document.getElementById(items[next]!.id)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = now ?? (typed && !narrows ? items[0] : undefined);
      if (pick) pick.run();
      else if (narrows) close();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (at) openAt("");
      else close();
    } else if (e.key === "Backspace" && at && !q) {
      openAt("");
    } else if (e.key === "Tab" && !phone) {
      close();
    }
  };

  const listId = `${id}-list`;
  const box = (className: string) => (
    <Input
      ref={input}
      role="combobox"
      aria-label={subName ? w.typeIn(subName) : findText}
      aria-expanded={at !== null}
      aria-controls={at !== null ? listId : undefined}
      aria-autocomplete="list"
      aria-activedescendant={now?.id}
      autoComplete="off"
      placeholder={at === null || narrows ? findText : subName ? w.typeIn(subName) : person ? w.type : findText}
      value={written}
      onChange={(e) => {
        if (at === null) openAt("");
        if (narrows) {
          setTyping(true);
          search.set(e.target.value);
        } else setQ(e.target.value);
        setActive(-1);
      }}
      onClick={() => at === null && openAt("")}
      onKeyDown={onKeyDown}
      className={`filter-bar-box ${className}`}
    />
  );

  const head = at ? (
    <div className="flex items-center gap-2 border-b border-base-300 px-2 py-2">
      {/* A phone's way back is beside the box. */}
      {!phone && (
        <Button variant="ghost" shape="square" size="sm" aria-label={w.back} onClick={() => openAt("")}>
          <ChevronLeft aria-hidden />
        </Button>
      )}
      <span className="min-h-8 flex-1 content-center font-semibold max-sm:ps-2">{subName}</span>
      {at === "month" && (
        <span className="flex items-center gap-1">
          <Button variant="ghost" shape="square" size="sm" aria-label={w.yearBefore} onClick={() => setYear(year - 1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <span aria-live="polite" className="font-semibold tabular-nums">{year}</span>
          <Button variant="ghost" shape="square" size="sm" aria-label={w.yearAfter} onClick={() => setYear(year + 1)}>
            <ChevronRight aria-hidden />
          </Button>
        </span>
      )}
    </div>
  ) : null;

  const status = asks && !answer ? w.searching : asks && answer?.people === null ? w.failed : null;
  const menu = (
    <>
      {items.length > 0 && (
        <div id={listId} role="listbox" aria-label={subName ?? w.filters} className="flex flex-col py-2">
          {groups.map((g) => (
            <div key={g.id} role="group" aria-label={g.label ?? subName ?? w.filters} className={g.look === "chips" ? "flex flex-wrap gap-2 px-4 pb-2" : g.look === "months" ? "grid grid-cols-3 gap-1 px-4 py-2" : "flex flex-col"}>
              {g.label && g.look !== "months" && <span aria-hidden className={`text-sm font-semibold text-secondary ${g.look === "chips" ? "basis-full" : "px-4 py-1.5"}`}>{g.label}</span>}
              {g.items.map((item) => {
                const here = now?.id === item.id;
                const look =
                  g.look === "chips"
                    ? `btn btn-sm ${here ? "bg-primary/10" : ""}`
                    : g.look === "months"
                      ? `rounded-field px-2 py-2 text-center ${item.on ? "bg-primary/10 font-semibold text-primary" : here ? "bg-primary/10" : "hover:bg-base-200"}`
                      : `flex min-h-11 items-center gap-3 px-4 py-2 ${here || (item.on && !item.opens) ? "bg-primary/10" : "hover:bg-base-200"}`;
                const Icon = item.icon;
                return (
                  // The box keeps the focus: arrows and Enter work from it, and this is the mouse's way.
                  <div key={item.id} id={item.id} role="option" aria-selected={!!item.on} onMouseDown={(e) => e.preventDefault()} onClick={item.run} className={`cursor-pointer ${look}`}>
                    {g.look !== "rows" ? (
                      g.look === "months" ? item.label.replace(/( de)? \d{4}$/, "") : item.label
                    ) : (
                      <>
                        {Icon ? <Icon aria-hidden className="size-4 flex-none" /> : item.on ? <Check aria-hidden className="size-4 flex-none text-primary" /> : <span aria-hidden className="size-4 flex-none" />}
                        <span className={`min-w-0 flex-1 truncate ${item.opens ? "font-semibold" : item.on ? "font-semibold text-primary" : ""}`}>{typed ? <Marked text={item.label} words={typed} /> : item.label}</span>
                        {item.aside !== undefined && <span className={`max-w-1/2 flex-none truncate tabular-nums ${item.opens && item.on ? "font-semibold text-primary" : "text-secondary"}`}>{item.aside}</span>}
                        {item.opens && <ChevronRight aria-hidden className="size-4 flex-none text-secondary" />}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {status && <p role="status" className="px-4 py-3 text-secondary">{status}</p>}
      {at === "period" && period?.dates && !typed && <Dates dates={period.dates} words={w} go={go} />}
      {!status && !items.length && !quiet && (
        <p role="status" className="px-4 py-3">
          <span className="font-semibold">{w.none}.</span> <span className="text-secondary">{w.noneText}</span>
        </p>
      )}
    </>
  );

  const tags = (place: string, short = false) => (
    <>
      {filters.filter((f) => f.menu).map((f) => (
        <button key={f.key} type="button" aria-label={w.change(f.label, nameOf(f))} onClick={(e) => openAt(f.key, e.currentTarget)} className={`${TAG} bg-base-200 ps-3 pe-2.5 ${place}`}>
          {nameOf(f)}
          <ChevronDown aria-hidden className="size-4" />
        </button>
      ))}
      {month && (
        <span role="group" aria-label={w.month} className={`${TAG} ${ON} ${place}`}>
          {month.value !== ALL_MONTHS && (
            <button type="button" aria-label={w.monthBefore} onClick={() => setMonth(step(month.value, -1))} className={END}>
              <ChevronLeft aria-hidden className="size-4" />
            </button>
          )}
          <button type="button" aria-label={w.change(w.month, monthName(month.value, short))} onClick={(e) => openAt("month", e.currentTarget)} className={`cursor-pointer ${month.value === ALL_MONTHS ? "px-3" : ""}`}>
            {monthName(month.value, short)}
          </button>
          {month.value !== ALL_MONTHS && (
            <button type="button" aria-label={w.monthAfter} onClick={() => setMonth(step(month.value, 1))} className={END}>
              <ChevronRight aria-hidden className="size-4" />
            </button>
          )}
        </span>
      )}
      {period && (
        <span role="group" aria-label={period.label} className={`${TAG} ${ON} ${place}`}>
          {period.before && (
            <button type="button" aria-label={w.before} onClick={() => go(period.before!)} className={END}>
              <ChevronLeft aria-hidden className="size-4" />
            </button>
          )}
          <button type="button" aria-label={w.change(period.label, period.value)} onClick={(e) => openAt("period", e.currentTarget)} className={`min-w-0 cursor-pointer truncate ${period.before ? "" : "ps-3"} ${period.after ? "" : "pe-3"}`}>
            {period.value}
          </button>
          {period.after && (
            <button type="button" aria-label={w.after} onClick={() => go(period.after!)} className={END}>
              <ChevronRight aria-hidden className="size-4" />
            </button>
          )}
        </span>
      )}
      {personOn && (
        <span className={`${TAG} ${ON} ${place}`}>
          <span className="truncate ps-3">{person.chosen ?? w.individual}</span>
          <button type="button" aria-label={w.remove(person.chosen ?? w.individual)} onClick={() => go({ client: "" })} className={END}>
            <X aria-hidden className="size-4" />
          </button>
        </span>
      )}
      {filters.filter(isOn).map((f) => (
        <span key={f.key} className={`${TAG} ${ON} ${place}`}>
          <button type="button" aria-label={w.change(f.label, nameOf(f))} onClick={(e) => openAt(f.key, e.currentTarget)} className="min-w-0 cursor-pointer truncate ps-3">{nameOf(f)}</button>
          <button type="button" aria-label={w.remove(nameOf(f))} onClick={() => setFilter(f, allOf(f))} className={END}>
            <X aria-hidden className="size-4" />
          </button>
        </span>
      ))}
    </>
  );

  const onSegment = () => (at === null ? openAt("") : close());
  return (
    <div data-filter-bar className="@container">
      <div ref={root} className="relative flex flex-col gap-2">
        {/* slop-ok: Silica's InputGroup holds one control; this frame holds tags, the box and the segments joined onto it */}
        <div role="group" aria-label={w.filters} className="filter-bar flex items-stretch rounded-box border border-base-300 bg-base-100">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-1.5 ps-3.5 pe-1.5">
            <Search aria-hidden className="size-4.5 flex-none" />
            {tags("@max-3xl:hidden")}
            {phone ? (
              // A phone's box opens the screen with the real one.
              <button type="button" onClick={() => openAt("")} className="min-h-9 min-w-0 flex-1 cursor-text truncate px-1 text-start text-secondary">{search?.words || findText}</button>
            ) : (
              box("min-w-40 flex-1")
            )}
            {anyOn && (
              <Button variant="link" size="sm" onClick={clear} className="flex-none text-base @max-3xl:hidden">{w.clear}</Button>
            )}
          </div>
          {children}
          <button type="button" aria-expanded={at !== null} onClick={onSegment} className={`${SEGMENT} px-4 @max-xl:px-3.5`}>
            <SlidersHorizontal aria-hidden className="size-4" />
            <span className="@max-xl:sr-only">{w.filters}</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 @3xl:hidden">{tags("", true)}</div>

        {at !== null && !phone && !quiet && (
          <div data-filter-menu className="popover absolute top-13 z-20 max-h-[min(32rem,70dvh)] w-116 max-w-full overflow-y-auto p-0" style={{ insetInlineStart: left }}>
            {head}
            {menu}
            {typed && !at && items.length > 0 && <p className="border-t border-base-300 px-4 py-2.5 text-sm text-secondary">{w.keys}</p>}
          </div>
        )}
      </div>

      <Drawer open={at !== null && phone} onOpenChange={(next: boolean) => !next && close()}>
        <DrawerContent side="bottom" aria-label={w.filters} className="h-dvh! max-h-none! gap-0! p-0!">
          <div className="flex items-center gap-2 border-b border-base-300 px-2 py-2 pe-4">
            <Button variant="ghost" shape="square" aria-label={w.back} onClick={() => (at ? openAt("") : close())}>
              <ChevronLeft aria-hidden />
            </Button>
            <InputGroup className="min-w-0 flex-1">
              <InputGroupAddon placement="start">
                <Search aria-hidden className="size-4.5" />
              </InputGroupAddon>
              {box("input-affix-start w-full")}
            </InputGroup>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {head}
            {menu}
            {!at && foot && <div className="px-4 py-3">{foot}</div>}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-base-300 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <Button onClick={clear} disabled={!anyOn}>{w.clearAll}</Button>
            <Button color="primary" onClick={close}>{show}</Button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

/** Two days picked by hand. A new first day past the last one moves the last one with it. */
function Dates({ dates: d, words: w, go }: { dates: NonNullable<BarPeriod["dates"]>; words: ListPageWords["bar"]; go: (changes: Record<string, string>) => void }) {
  const id = useId();
  const drop = Object.fromEntries((d.drops ?? []).map((k) => [k, ""]));
  const field = (key: "from" | "to", label: string, set: (day: string) => void) => (
    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span id={`${id}-${key}`} className="text-sm font-semibold">{label}</span>
      <DateField mode="pick" lang={d.lang} labelledBy={`${id}-${key}`} value={d[key]} {...(d.min ? { min: d.min } : {})} {...(d.max ? { max: d.max } : {})} onValueChange={(day) => day && set(day)} />
    </span>
  );
  return (
    <div className="flex flex-wrap gap-3 border-t border-base-300 px-4 py-3">
      {field("from", w.from, (day) => go({ ...drop, from: day, to: day > d.to ? day : d.to }))}
      {field("to", w.to, (day) => go({ ...drop, from: day < d.from ? day : d.from, to: day }))}
    </div>
  );
}

const TAG = "inline-flex h-9 max-w-full flex-none items-center gap-1 rounded-full font-semibold whitespace-nowrap";
const ON = "bg-primary/10 text-primary";
const END = "grid size-9 flex-none cursor-pointer place-items-center rounded-full hover:bg-primary/10";

/** The part of a name that was typed, in bold. */
function Marked({ text, words }: { text: string; words: string }) {
  const at = plain(text).length === text.length ? plain(text).indexOf(plain(words)) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <b>{text.slice(at, at + words.length)}</b>
      {text.slice(at + words.length)}
    </>
  );
}
