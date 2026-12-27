"use client";

import { createContext, use, useCallback, useEffect, useId, useMemo, useState, type ElementType, type ReactNode } from "react";
import { ToastProvider, useToast } from "@wizeworks/silicaui-react";
import { listPageWords, type Lang } from "@tendline/i18n";
import { NoticePill, type NoticeGroup } from "../notice-pill/notice-pill";

export type { NoticeAct, NoticeGroup, NoticeItem } from "../notice-pill/notice-pill";
export { useToast };

interface Source {
  /** The page, for what was dismissed: "service-logs". Never a person's name. */
  name: string;
  groups: NoticeGroup[];
}

const Tell = createContext<((id: string, source: Source | null) => void) | null>(null);
const Told = createContext<{ sources: Source[]; person: string; lang: Lang; link: ElementType } | null>(null);

/**
 * D-158: the alerts and the toasts of an app, once around all its pages. A page says what needs a look with
 * `useAlerts` (or `PageAlerts` from the server) and what just happened with `useToast`; neither draws anything itself.
 * `person`: who is signed in, so what they dismiss is theirs. `link`: the app's own Link.
 */
export function AppAlerts({ person, lang, link, children }: { person: string; lang: Lang; link: ElementType; children: ReactNode }) {
  const [told, setTold] = useState<ReadonlyMap<string, Source>>(new Map());
  const tell = useCallback((id: string, source: Source | null) => {
    setTold((was) => {
      if (!source && !was.has(id)) return was;
      const next = new Map(was);
      if (source) next.set(id, source);
      else next.delete(id);
      return next;
    });
  }, []);
  const value = useMemo(() => ({ sources: [...told.values()], person, lang, link }), [told, person, lang, link]);
  return (
    <ToastProvider>
      <Tell value={tell}>
        <Told value={value}>{children}</Told>
      </Tell>
    </ToastProvider>
  );
}

/**
 * What needs a look on this page, in the app's one pill while the page is open. Never for safety, for a mistake in a
 * form, nor for a fact about the record on screen: those are a `PageNote` (components.md, Messages).
 */
export function useAlerts(name: string, groups: NoticeGroup[]): void {
  const tell = use(Tell);
  const id = useId();
  useEffect(() => {
    tell?.(id, groups.some((g) => g.ids.length) ? { name, groups: groups.filter((g) => g.ids.length) } : null);
  }, [tell, id, name, groups]);
  useEffect(() => () => tell?.(id, null), [tell, id]);
}

/** `useAlerts` for a page drawn on the server. */
export function PageAlerts({ name, groups }: { name: string; groups: NoticeGroup[] }) {
  useAlerts(name, groups);
  return null;
}

const keyOf = (name: string, person: string) => `tendline-notice:${name}:${person}`;
const idsOf = (groups: NoticeGroup[]) => groups.flatMap((g) => g.ids.map((x) => `${g.key}:${x}`));
/** Where the browser refuses storage: what was dismissed since the page was loaded. */
const kept = new Map<string, string[]>();
function dismissed(key: string): Set<string> {
  const here = kept.get(key);
  if (here) return new Set(here);
  try {
    const was: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(was) ? was.filter((x): x is string => typeof x === "string") : []);
  } catch {
    // Storage is off or holds something else: nothing was dismissed.
    return new Set();
  }
}

/** The app's one pill, at the end of the page's own column in the layout, so it stays centred on that column. */
export function AlertPill() {
  const told = use(Told);
  const [, again] = useState(0);
  if (!told) return null;
  // Pages tell from an effect, so there is a source only in the browser, where what was dismissed can be read.
  const { sources, person, lang, link } = told;
  const live = sources.filter((s) => {
    const gone = dismissed(keyOf(s.name, person));
    return idsOf(s.groups).some((x) => !gone.has(x));
  });
  if (!live.length) return null;
  const dismiss = () => {
    for (const s of live) {
      const key = keyOf(s.name, person);
      const ids = idsOf(s.groups);
      kept.set(key, ids);
      try {
        localStorage.setItem(key, JSON.stringify(ids));
        // slop-ok: a browser may refuse storage
      } catch {
        // `kept` still has it until the page is loaded again.
      }
    }
    again((n) => n + 1);
  };
  return <NoticePill key={live.map((s) => s.name).join()} groups={live.flatMap((s) => s.groups)} words={listPageWords(lang).pill} link={link} onDismiss={dismiss} />;
}

export interface Told {
  title: string;
  text?: string | undefined;
  type?: "success" | "warning" | "error" | "info";
}

/**
 * A toast for something done on the way to this page: a form that saved and came here with `?saved=1`. `params` are
 * the words in the address that say so. They leave the address with the toast, so reloading the page says nothing twice.
 */
export function ArrivalToast({ params, title, text, type = "success" }: Told & { params: string[] }) {
  const { add } = useToast();
  // After every draw: the same page can be come to again, and once told the words are gone.
  useEffect(() => {
    const at = new URL(window.location.href);
    if (!params.some((p) => at.searchParams.has(p))) return;
    for (const p of params) at.searchParams.delete(p);
    window.history.replaceState(null, "", at);
    add({ title, description: text, type, ...(type === "error" ? { timeout: 0 } : {}) });
  });
  return null;
}

/** A toast each time a form's action answers with a new result. `result`: the action's answer, null until it worked. */
export function useDoneToast(result: object | null, told: Told): void {
  const { add } = useToast();
  const { title, text, type = "success" } = told;
  const [last, setLast] = useState<object | null>(result);
  useEffect(() => {
    if (result === last) return;
    setLast(result);
    if (result) add({ title, description: text, type });
  }, [result, last, add, title, text, type]);
}
