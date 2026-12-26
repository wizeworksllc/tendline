"use client";

import { Fragment, useEffect, useId, useState, type ElementType } from "react";
import type { ListPageWords } from "@tendline/i18n";
import { AlertTriangle, ChevronDown, ChevronUp, X } from "../../icons";

export interface NoticeItem {
  id: string;
  title: string;
  text: string;
  /** At the row's end: whose it is. */
  aside?: string | undefined;
  facts: { label: string; value: string; warn?: boolean }[];
  href: string;
  open: string;
}
export interface NoticeGroup {
  key: string;
  /** Its heading when there is more than one group. */
  label: string;
  /** The pill's words when it is the only group, whole and for a phone. */
  title: string;
  short: string;
  text: string;
  tone: "warning" | "error";
  /** Everything in the group, the rows that do not show too: how the pill knows what is new. */
  ids: string[];
  items: NoticeItem[];
  /** The list with only these. */
  listHref: string;
  listLabel: string;
}

const keyOf = (name: string) => `tendline-notice:${name}`;
function dismissed(name: string): Set<string> {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(keyOf(name)) ?? "[]");
    return new Set(Array.isArray(kept) ? kept.filter((x): x is string => typeof x === "string") : []);
  } catch {
    // Storage is off or holds something else: nothing was dismissed.
    return new Set();
  }
}

/**
 * D-154: what needs a look on a page, over it at the bottom, one dark pill for all of it. Show them grows it into the
 * list, and a row opens to its facts, so the reader decides before leaving the page. Dismissed, it comes back only
 * when something new is in it. Never for safety, nor for a fact about the record on screen: those stay in the page.
 *
 * name: the page and the person, so two people on one computer do not dismiss for each other. Only ids are kept.
 */
export function NoticePill({ name, groups, words: w, link: LinkAs }: { name: string; groups: NoticeGroup[]; words: ListPageWords["pill"]; link: ElementType }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState<string | null>(null);
  // What this browser remembers is known only after the page is drawn.
  const [gone, setGone] = useState<Set<string> | null>(null);
  useEffect(() => setGone(dismissed(name)), [name]);
  const ids = groups.flatMap((g) => g.ids.map((x) => `${g.key}:${x}`));
  if (!gone || ids.every((x) => gone.has(x))) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(keyOf(name), JSON.stringify(ids));
      // slop-ok: a browser may refuse storage
    } catch {
      // Nothing else to do: it stays away until the page is loaded again.
    }
    setGone(new Set(ids));
    setOpen(false);
  };
  const only = groups.length === 1 ? groups[0]! : null;
  const title = only ? only.title : w.look(ids.length);
  return (
    // Its own room at the end of the page, so the last row is never under it.
    <div className="flex h-14 flex-none justify-center">
      <section
        data-notice-pill={open ? "open" : "small"}
        aria-label={title}
        className="notice-pill notice-dark"
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <div className={`flex flex-none items-center gap-3 ps-4 pe-2 ${open ? "border-b border-base-300 py-2" : "min-h-12"}`}>
          <AlertTriangle aria-hidden className={`size-4.5 flex-none ${only?.tone === "error" ? "text-error" : "text-warning"}`} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className={open ? "font-semibold" : "font-semibold sm:whitespace-nowrap"}>
              {only && !open ? (
                <>
                  <span className="max-sm:hidden">{title}</span>
                  <span className="sm:hidden">{only.short}</span>
                </>
              ) : title}
            </span>
            {open && only && <span className="text-sm text-secondary">{only.text}</span>}
          </div>
          {!open && (
            <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="inline-flex min-h-11 flex-none cursor-pointer items-center gap-1 px-2 font-semibold text-primary">
              <span className="max-sm:hidden">{w.showThem}</span>
              <span className="sm:hidden">{w.show}</span>
              <ChevronUp aria-hidden className="size-4" />
            </button>
          )}
          <span className="flex flex-none">
            {open && (
              <button type="button" aria-label={w.small} aria-expanded onClick={() => setOpen(false)} className={ICON}>
                <ChevronDown aria-hidden className="size-4.5" />
              </button>
            )}
            <button type="button" aria-label={w.dismiss} onClick={dismiss} className={ICON}>
              <X aria-hidden className="size-4.5" />
            </button>
          </span>
        </div>
        {open && (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {groups.map((g) => (
                <Fragment key={g.key}>
                  {!only && (
                    <div className="flex items-center justify-between gap-3 border-b border-base-300 px-4 py-2">
                      <h2 className={`text-base font-semibold ${g.tone === "error" ? "text-error" : "text-warning"}`}>{g.label}</h2>
                      <LinkAs href={g.listHref} scroll={false} onClick={() => setOpen(false)} className="font-semibold text-primary hover:underline">{g.listLabel}</LinkAs>
                    </div>
                  )}
                  <ul>
                    {g.items.map((n) => {
                      const isOpen = row === n.id;
                      return (
                        <li key={n.id} className={`border-b border-base-300 ${isOpen ? "bg-base-200" : ""}`}>
                          <button type="button" aria-expanded={isOpen} aria-controls={`${id}-${n.id}`} onClick={() => setRow(isOpen ? null : n.id)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-start hover:bg-base-200">
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="font-semibold">{n.title}</span>
                              <span className="text-sm text-secondary">{n.text}</span>
                            </span>
                            {n.aside && <span className="flex-none text-secondary max-sm:hidden">{n.aside}</span>}
                            {isOpen ? <ChevronUp aria-hidden className="size-4 flex-none" /> : <ChevronDown aria-hidden className="size-4 flex-none" />}
                          </button>
                          <div id={`${id}-${n.id}`} hidden={!isOpen} className="px-4 pb-4">
                            <dl className="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-3 gap-y-1 pb-3">
                              {n.facts.map((x) => (
                                <Fragment key={x.label}>
                                  <dt className="text-secondary">{x.label}</dt>
                                  <dd className={x.warn ? "font-semibold text-warning" : ""}>{x.value}</dd>
                                </Fragment>
                              ))}
                            </dl>
                            <LinkAs href={n.href} scroll={false} onClick={() => setOpen(false)} className="btn">{n.open}</LinkAs>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {g.ids.length > g.items.length && <p className="border-b border-base-300 px-4 py-2 text-sm text-secondary">{w.more(g.ids.length - g.items.length)}</p>}
                </Fragment>
              ))}
            </div>
            <div className={`flex flex-none items-center justify-between gap-3 px-4 py-2.5 ${only ? "" : "max-sm:hidden"}`}>
              <span className="text-sm text-secondary max-sm:hidden">{w.stay}</span>
              {only && (
                <LinkAs href={only.listHref} scroll={false} onClick={() => setOpen(false)} className="btn btn-outline">{only.listLabel}</LinkAs>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

const ICON = "grid size-11 cursor-pointer place-items-center rounded-full hover:bg-base-200";
