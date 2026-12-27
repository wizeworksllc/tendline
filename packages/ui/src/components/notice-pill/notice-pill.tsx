"use client";

import { Fragment, useEffect, useId, useRef, useState, useTransition, type ElementType } from "react";
import type { ListPageWords } from "@tendline/i18n";
import { AlertTriangle, ChevronDown, ChevronUp, X } from "../../icons";

/** What a row leads to: a page, or a step that runs in place and answers why it was refused, or null once done. */
export type NoticeAct = { label: string; href: string } | { label: string; run: () => Promise<string | null> };
export interface NoticeItem {
  id: string;
  title: string;
  text: string;
  /** At the row's end: whose it is. */
  aside?: string | undefined;
  facts?: { label: string; value: string; warn?: boolean }[];
  /** Left out for a line the reader can only read. */
  act?: NoticeAct | undefined;
}
export interface NoticeGroup {
  key: string;
  /** Its heading when there is more than one group; its title when left out. */
  label?: string;
  /** The pill's words when it is the only group, whole and for a phone. Left out: "3 things need a look". */
  title?: string;
  short?: string;
  text?: string;
  tone: "warning" | "error";
  /** Everything in the group, the rows that do not show too: how the pill knows what is new. */
  ids: string[];
  items: NoticeItem[];
  /** The list with only these. */
  list?: { href: string; label: string };
  /** Its links open over this page, or narrow its list, so the page must not scroll. */
  over?: boolean;
}

/** The step of a row that runs in place. */
function RunAct({ act, about }: { act: { label: string; run: () => Promise<string | null> }; about: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button type="button" className="btn" aria-label={`${act.label}: ${about}`} aria-busy={pending} disabled={pending} onClick={() => start(async () => setError(await act.run()))}>
        {act.label}
      </button>
      {error && <p role="alert" className="pt-2 text-sm text-error">{error}</p>}
    </>
  );
}

/**
 * D-154, D-158: what needs a look, over the page at the bottom, one dark pill for all of it. Show them grows it into
 * the list, and a row opens to its facts, so the reader decides before leaving the page. Drawn only by `AlertPill`.
 */
export function NoticePill({ groups, words: w, link: LinkAs, onDismiss }: { groups: NoticeGroup[]; words: ListPageWords["pill"]; link: ElementType; onDismiss: () => void }) {
  const id = useId();
  const box = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  // One thing alone opens with its details.
  const alone = groups.length === 1 && groups[0]!.ids.length === 1 && groups[0]!.items.length === 1;
  const [row, setRow] = useState<string | null>(alone ? `${groups[0]!.key}:${groups[0]!.items[0]!.id}` : null);
  // A toast that has no room beside the pill goes over it (tendline.css).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const root = document.documentElement;
    const seen = new ResizeObserver(() => root.style.setProperty("--pill-h", `${el.offsetHeight}px`));
    seen.observe(el);
    return () => {
      seen.disconnect();
      root.style.removeProperty("--pill-h");
    };
  }, []);
  const count = groups.reduce((n, g) => n + g.ids.length, 0);
  const only = groups.length === 1 ? groups[0]! : null;
  const title = only?.title ?? w.look(count);
  const short = only?.short ?? title;
  return (
    // Its own room at the end of the page, so the last row is never under it.
    <div className="flex h-14 flex-none justify-center">
      <section
        ref={box}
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
              {open || short === title ? title : (
                <>
                  <span className="max-sm:hidden">{title}</span>
                  <span className="sm:hidden">{short}</span>
                </>
              )}
            </span>
            {open && only?.text && <span className="text-sm text-secondary">{only.text}</span>}
          </div>
          {!open && (
            <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="inline-flex min-h-11 flex-none cursor-pointer items-center gap-1 px-2 font-semibold text-primary">
              <span className="max-sm:hidden">{count === 1 ? w.showIt : w.showThem}</span>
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
            <button type="button" aria-label={w.dismiss} onClick={onDismiss} className={ICON}>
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
                      <h2 className={`text-base font-semibold ${g.tone === "error" ? "text-error" : "text-warning"}`}>{g.label ?? g.title ?? w.look(g.ids.length)}</h2>
                      {g.list && <LinkAs href={g.list.href} scroll={!g.over} onClick={() => setOpen(false)} className="font-semibold text-primary hover:underline">{g.list.label}</LinkAs>}
                    </div>
                  )}
                  <ul>
                    {g.items.map((n) => {
                      const key = `${g.key}:${n.id}`;
                      const isOpen = row === key;
                      return (
                        <li key={n.id} className={`border-b border-base-300 ${isOpen ? "bg-base-200" : ""}`}>
                          <button type="button" aria-expanded={isOpen} aria-controls={`${id}-${key}`} onClick={() => setRow(isOpen ? null : key)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-start hover:bg-base-200">
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="font-semibold">{n.title}</span>
                              <span className="text-sm text-secondary">{n.text}</span>
                            </span>
                            {n.aside && <span className="flex-none text-secondary max-sm:hidden">{n.aside}</span>}
                            {isOpen ? <ChevronUp aria-hidden className="size-4 flex-none" /> : <ChevronDown aria-hidden className="size-4 flex-none" />}
                          </button>
                          <div id={`${id}-${key}`} hidden={!isOpen} className="px-4 pb-4">
                            {n.facts?.length ? <dl className="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-3 gap-y-1 pb-3">
                              {n.facts.map((x) => (
                                <Fragment key={x.label}>
                                  <dt className="text-secondary">{x.label}</dt>
                                  <dd className={x.warn ? "font-semibold text-warning" : ""}>{x.value}</dd>
                                </Fragment>
                              ))}
                            </dl> : null}
                            {n.act && ("href" in n.act ? <LinkAs href={n.act.href} scroll={!g.over} onClick={() => setOpen(false)} className="btn">{n.act.label}</LinkAs> : <RunAct act={n.act} about={n.title} />)}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {g.ids.length > g.items.length && <p className="border-b border-base-300 px-4 py-2 text-sm text-secondary">{w.more(g.ids.length - g.items.length)}</p>}
                </Fragment>
              ))}
            </div>
            <div className={`flex flex-none items-center justify-between gap-3 px-4 py-2.5 ${only?.list ? "" : "max-sm:hidden"}`}>
              <span className="text-sm text-secondary max-sm:hidden">{w.stay}</span>
              {only?.list && (
                <LinkAs href={only.list.href} scroll={!only.over} onClick={() => setOpen(false)} className="btn btn-outline">{only.list.label}</LinkAs>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

const ICON = "grid size-11 cursor-pointer place-items-center rounded-full hover:bg-base-200";
