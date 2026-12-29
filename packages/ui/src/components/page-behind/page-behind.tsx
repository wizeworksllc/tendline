"use client";

import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";

let stale = false;
/** The page is read again once the modal or panel that is open has closed. */
export const refreshAfterClose = () => {
  stale = true;
};

/** On the server a page kept in `~` is known by where its files are; the browser knows it by its address. Both must read the same. */
const plain = (path: string) => path.replace("/~/", "/");

/** Where the page itself is in the browser's history. What is after it was opened over it. */
let page: { path: string; at: number } | null = null;
/** Not in every browser yet: without it, a record takes the place of the last one only. */
const historyAt = () => window.navigation?.currentEntry?.index ?? null;

/**
 * D-172: a record opened from the page takes the place of all that is open over it: the last record, and the ones that
 * one was opened from. `replace`: the app router's.
 */
export function openInPlace(to: string, replace: (to: string) => void): void {
  const now = historyAt();
  const over = page && now !== null ? now - page.at : 0;
  // A record opened by its own address is the page's own place, so none is kept over it.
  const extra = hosted === null ? over - 1 : over;
  if (extra < 1) return replace(to);
  window.addEventListener("popstate", () => replace(to), { once: true });
  history.go(-extra);
}

const Behind = createContext<{ path: string; query: URLSearchParams | null } | null>(null);

/**
 * D-152: with a modal or a side panel open over a page, the address is the one that is open. The page behind still
 * has its own: its filters, pager and tabs read it with `usePageAddress`, so they keep working beside an open panel.
 * The app passes its router's words: `segments` of the page itself, `now` and `params` of the address, and its `refresh`.
 */
export function PageBehind({ segments, now: at, params, refresh, children }: { segments: string[]; now: string; params: string; refresh: () => void; children: ReactNode }) {
  const now = plain(at);
  useEffect(() => {
    if (!stale) return;
    stale = false;
    refresh();
  }, [now, refresh]);
  // `~` holds pages whose address looks like a record's (each app's lib/plain-pages.ts); it is not in the address.
  const path = `/${segments.filter((s) => s !== "~" && !s.startsWith("(") && !s.startsWith("__")).join("/")}`;
  useEffect(() => {
    const at = historyAt();
    if (now === path && at !== null) page = { path, at };
    // Not seen at its own address, so its place is not known.
    else if (page?.path !== path) page = null;
  }, [now, path, params]);
  const [seen, setSeen] = useState<{ path: string; params: string } | null>(null);
  // What the page's own address said last, kept while something is open over it.
  if (now === path && (seen?.path !== path || seen.params !== params)) setSeen({ path, params });
  const query = seen?.path === path ? seen.params : null;
  const value = useMemo(() => ({ path, query: query === null ? null : new URLSearchParams(query) }), [path, query]);
  return <Behind value={value}>{children}</Behind>;
}

/** The page's own path and query, also while something is open over it. `over`: something is. */
export function usePageAddress(at: string, params: URLSearchParams): { path: string; params: URLSearchParams; over: boolean } {
  const now = plain(at);
  const behind = use(Behind);
  if (!behind || behind.path === now) return { path: now, params, over: false };
  return { path: behind.path, params: behind.query ?? new URLSearchParams(), over: true };
}

/** One panel or modal drawn by a page itself, not over it: where closing goes when another one has taken its place. */
let hosted: string | null = null;
export const hostedBack = () => hosted;
export function useHosted(back: string | null): void {
  useEffect(() => {
    if (back === null) return;
    hosted = back;
    return () => {
      hosted = null;
    };
  }, [back]);
}
