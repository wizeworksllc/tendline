"use client";

import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Drawer, DrawerContent, DrawerDescription, DrawerTitle, Heading } from "@wizeworks/silicaui-react";
import { X } from "../../icons";
import { useSide } from "../../use-side";

export interface SidePanelWords {
  close: string;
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

/**
 * D-148: one service log over the page it was opened on: read, written or added. From the right, 600 px wide, the
 * page dimmed behind it; on a phone a sheet from the bottom. The heading stays at the top and
 * `SidePanelFoot` at the bottom while `SidePanelBody` scrolls between them. The app decides where closing goes
 * (`onClose`). Escape, the X, Cancel and a click outside all ask first when something was typed.
 */
export function SidePanel({ title, badge, sub, words: w, onClose, children }: { title: ReactNode; badge?: ReactNode; sub?: ReactNode; words: SidePanelWords; onClose: () => void; children: ReactNode }) {
  const side = useSide();
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLSpanElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  // A form starts on its first field; a log to read starts on its heading, not on the X.
  // On a phone it stays on the heading, so the keyboard does not cover the form before it is read.
  const first = () => (window.matchMedia("(min-width: 40rem)").matches && inside.current?.querySelector<HTMLElement>("form input, form select")) || heading.current || true;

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

  return (
    <Drawer open onOpenChange={(open: boolean) => !open && panel.leave()}>
      <DrawerContent
        side={side}
        initialFocus={first}
        className={`gap-0 overflow-hidden p-0 outline-none ${side === "right" ? "w-[37.5rem] max-w-[calc(100vw-2.5rem)]" : "rounded-t-box"}`}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-base-300 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span ref={heading} tabIndex={-1} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 outline-none">
              <DrawerTitle className="text-xl leading-snug">{title}</DrawerTitle>
              {badge}
            </span>
            {sub && <DrawerDescription className="text-sm text-secondary">{sub}</DrawerDescription>}
          </div>
          <Button type="button" variant="ghost" shape="square" aria-label={w.close} onClick={panel.leave} className="-my-1 -mr-2 shrink-0">
            <X aria-hidden />
          </Button>
        </header>
        <div ref={inside} className="contents">
          <Context value={panel}>{children}</Context>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** What scrolls between the heading and the foot. */
export function SidePanelBody({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-auto flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">{children}</div>;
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
  return (
    <section className={`flex flex-col gap-3 ${first ? "" : "border-t border-base-300 pt-4"}`}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <Heading level={3} size={6}>{title}</Heading>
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
