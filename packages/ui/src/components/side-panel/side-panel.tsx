"use client";

import { createContext, use, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Heading } from "@wizeworks/silicaui-react";
import { ChevronDown, ChevronLeft, ChevronUp, X } from "../../icons";

export interface SidePanelWords {
  close: string;
  /** The way out on a phone, where the panel fills the screen. */
  back: string;
  previous: string;
  next: string;
  /** Asked before what was typed is lost. */
  ask: string;
  keep: string;
  discard: string;
}

interface Panel {
  /** Close, asking first when something was typed. */
  leave: () => void;
  /** Something typed is not saved yet. */
  guard: (typed: boolean) => void;
  asking: ReactNode;
}
const Context = createContext<Panel | null>(null);

/** For a form in the panel: its Cancel button, and whether something typed would be lost. */
export function useSidePanel(typed = false): { leave: () => void } {
  const panel = use(Context);
  const guard = panel?.guard;
  useEffect(() => guard?.(typed), [guard, typed]);
  return { leave: panel?.leave ?? (() => {}) };
}

/** The rows of the list beside the panel, each by the link that opens it. */
const rowLinks = (path: string) => {
  // The same address for any record: its ids can be any id.
  const id = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  const same = new RegExp(`^${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(id, id.source)}$`, "i");
  return [...document.querySelectorAll<HTMLAnchorElement>(".app-canvas .row-link-host a.row-link")].filter((a) => !a.closest("[data-side-panel]") && same.test(a.pathname));
};

/**
 * D-152 (components.md, Overlays): one record to read, beside the page it was opened from, with no backdrop. From
 * 1280 px the page gets narrower and nothing is covered (tendline.css); under that it lies over the right side, and on
 * a phone it fills the screen. The heading stays at the top and `SidePanelFoot` at the bottom while `SidePanelBody`
 * scrolls. The row it belongs to is marked; Previous, Next and a click on any other record on the page change the record
 * in place. `path`: the address of the record that is open. `opens`: the addresses that open a panel. `go`: open another in its place. Changing a record is a `FormModal`.
 */
export function SidePanel({ title, badge, sub, words: w, path, opens, go, onClose, children }: { title: ReactNode; badge?: ReactNode; sub?: ReactNode; words: SidePanelWords; path: string; opens: (path: string) => boolean; go: (href: string) => void; onClose: () => void; children: ReactNode }) {
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const [near, setNear] = useState<{ previous: string | null; next: string | null } | null>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  const panel = useMemo<Panel>(
    () => ({
      guard: (now) => {
        typed.current = now;
      },
      leave: () => {
        if (!typed.current) return onClose();
        setAsking(true);
        requestAnimationFrame(() => keep.current?.focus());
      },
      asking: asking ? (
        <div role="group" aria-label={w.ask} className="flex w-full flex-wrap items-center justify-between gap-3">
          <p role="alert" className="font-medium">{w.ask}</p>
          <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
            <Button ref={keep} type="button" onClick={() => setAsking(false)}>{w.keep}</Button>
            <Button type="button" color="error" onClick={onClose}>{w.discard}</Button>
          </div>
        </div>
      ) : null,
    }),
    [asking, onClose, w],
  );

  useEffect(() => heading.current?.focus({ preventScroll: true }), [path]);

  // The list beside it: which row is open, and the ones above and below. The list can change while the panel is open.
  useEffect(() => {
    const mark = () => {
      const links = rowLinks(path);
      const at = links.findIndex((a) => a.pathname === path);
      links.forEach((a, i) => {
        const row = a.closest(".row-link-host")!;
        if (i === at) row.setAttribute("data-open", "");
        else row.removeAttribute("data-open");
      });
      const href = (i: number) => (links[i] ? links[i].pathname + links[i].search : null);
      const now = at < 0 ? null : { previous: href(at - 1), next: href(at + 1) };
      setNear((was) => (was?.previous === now?.previous && was?.next === now?.next && !was === !now ? was : now));
    };
    mark();
    const canvas = document.querySelector(".app-canvas");
    const watch = new MutationObserver(mark);
    if (canvas) watch.observe(canvas, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      document.querySelectorAll(".row-link-host[data-open]").forEach((r) => r.removeAttribute("data-open"));
    };
  }, [path]);

  useEffect(() => {
    // D-172: a record on the page opens in place of this one, whatever its kind, so records never pile up behind it
    // and closing goes back to the page in one step. A link in the panel or in a dialog opens on top.
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest?.<HTMLAnchorElement>(".app-canvas a[href]");
      if (!link || link.target || link.origin !== location.origin || link.closest("[data-side-panel], [role=dialog], [role=alertdialog]") || !opens(link.pathname)) return;
      e.preventDefault();
      e.stopPropagation();
      if (typed.current) return panel.leave();
      if (link.pathname !== location.pathname) go(link.pathname + link.search);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("[role=dialog], [role=alertdialog], [role=menu], [role=listbox]")) return;
      panel.leave();
    };
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", key);
    };
  }, [opens, go, panel]);

  const step = (to: string | null, label: string, icon: ReactNode) => (
    <Button type="button" variant="ghost" shape="square" aria-label={label} disabled={!to} onClick={() => (typed.current ? panel.leave() : to && go(to))}>
      {icon}
    </Button>
  );
  return (
    <aside data-side-panel aria-labelledby={id} className="side-panel flex flex-col overflow-hidden bg-base-100">
      <header className="flex shrink-0 items-start gap-2 border-b border-base-300 px-4 py-4 sm:px-6">
        <Button type="button" variant="ghost" shape="square" aria-label={w.back} onClick={panel.leave} className="-my-1 -ml-2 shrink-0 sm:hidden">
          <ChevronLeft aria-hidden />
        </Button>
        <div className="flex min-w-0 flex-auto flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Heading level={2} size={4} id={id} ref={heading} tabIndex={-1} className="min-w-0 break-words outline-none">{title}</Heading>
            {badge}
          </div>
          {sub && <div className="text-sm text-secondary">{sub}</div>}
        </div>
        <div className="-my-1 -mr-2 flex shrink-0">
          {near && step(near.previous, w.previous, <ChevronUp aria-hidden />)}
          {near && step(near.next, w.next, <ChevronDown aria-hidden />)}
          <Button type="button" variant="ghost" shape="square" aria-label={w.close} onClick={panel.leave} className="max-sm:hidden">
            <X aria-hidden />
          </Button>
        </div>
      </header>
      <Context value={panel}>{children}</Context>
    </aside>
  );
}

/** What scrolls between the heading and the foot. */
export function SidePanelBody({ children }: { children: ReactNode }) {
  return <div tabIndex={0} className="side-panel-body flex min-h-0 flex-auto flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">{children}</div>;
}

/** The panel's buttons, always in reach: `start` at the left, the main job last at the right. On a phone they share the width. */
export function SidePanelFoot({ start, children }: { start?: ReactNode; children?: ReactNode }) {
  const panel = use(Context);
  return (
    <footer data-action-footer="panel" className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-base-300 bg-base-200 px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6">
      {panel?.asking}
      {/* Hidden, not taken away, so a button that is working keeps its state. */}
      <div className={panel?.asking ? "hidden" : "contents"}>
        {start && <div className="flex min-w-0 items-center gap-2 max-sm:contents max-sm:*:flex-auto">{start}</div>}
        {children && <div className="ms-auto flex flex-wrap items-center justify-end gap-2 max-sm:flex-auto max-sm:*:flex-auto">{children}</div>}
      </div>
    </footer>
  );
}

/** One part of the panel under a line: its heading, one link or small button at the right, then its content. `first`: nothing but a notice stands above it, so no line. */
export function SidePanelSection({ title, action, first = false, children }: { title: ReactNode; action?: ReactNode; first?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-3 ${first ? "" : "border-t border-base-300 pt-4"}`}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <Heading level={3} size={6} id={id}>{title}</Heading>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Facts, one a line: what it is at the left, the fact at the right. */
export function SidePanelRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-base-300 border-t border-base-300">
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-4 py-2.5 last:pb-0">
          <dt className="shrink-0 text-secondary">{r.label}</dt>
          <dd className="min-w-0 text-end break-words">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Answers on a form, each under its question. `empty`: what to say when nothing was written. */
export function SidePanelAnswers({ rows, empty }: { rows: { label: string; text: string | null }[]; empty: string }) {
  return (
    <dl className="flex flex-col gap-3">
      {rows.map((r) => (
        <div key={r.label} className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold">{r.label}</dt>
          <dd className={r.text ? "whitespace-pre-line break-words" : "text-secondary"}>{r.text ?? empty}</dd>
        </div>
      ))}
    </dl>
  );
}
