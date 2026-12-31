"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "@wizeworks/silicaui-react";
import { X } from "../../icons";

export interface FormModalWords {
  close: string;
  /** Asked before what was typed is lost. */
  ask: string;
  keep: string;
  discard: string;
}

interface Modal {
  /** Close, asking first when something was typed. */
  leave: () => void;
  /** Close now: it is saved. */
  close: () => void;
  /** Whether something typed would be lost, asked when the person leaves. Gives back how to stop asking it. */
  guard: (typed: () => boolean) => () => void;
  asking: ReactNode;
}
const Context = createContext<Modal | null>(null);

/** For the form in the modal: its Cancel button, closing once saved, and whether something typed would be lost. */
export function useFormModal(typed?: () => boolean): { leave: () => void; close: () => void } {
  const modal = use(Context);
  const guard = modal?.guard;
  const now = useRef(typed);
  useEffect(() => {
    now.current = typed;
  });
  useEffect(() => guard?.(() => now.current?.() ?? false), [guard]);
  return { leave: modal?.leave ?? (() => {}), close: modal?.close ?? (() => {}) };
}

/** What a form would send now, as text. */
const holds = (form: HTMLFormElement) => JSON.stringify([...new FormData(form)].map(([k, v]) => [k, typeof v === "string" ? v : v.name]));

/** For a form of plain fields: whether it holds something else than when it opened. */
export function useTypedForm(form: RefObject<HTMLFormElement | null>): () => boolean {
  const start = useRef<string | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (form.current) start.current = holds(form.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [form]);
  return useCallback(() => form.current !== null && start.current !== null && holds(form.current) !== start.current, [form]);
}

const WIDTH = { short: "max-w-[460px]", mid: "max-w-[520px]", wide: "max-w-[640px]", long: "max-w-[800px]" };

/**
 * D-152 (components.md, Overlays): adding or editing one thing, over the page it was pressed on, with the backdrop.
 * `short` is 460 px, `mid` 520 px, `wide` 640 px, `long` 800 px. `fill`: the whole screen on a phone, read from its heading (CRISIS-07). The title and the buttons (`FormModalFoot`) stay in view while
 * `FormModalBody` scrolls; under 520 px it is a sheet from the bottom. A click on the backdrop never closes it.
 * Escape, the X and Cancel ask first when something was typed, in the same modal, never in a second one.
 */
export function FormModal({ title, sub, size = "long", fill = false, words: w, onClose, children }: { title: ReactNode; sub?: ReactNode; size?: keyof typeof WIDTH; fill?: boolean; words: FormModalWords; onClose: () => void; children: ReactNode }) {
  // Each form inside asks for itself: a form that swaps in another form (VISIT-38) keeps both asking until one goes.
  const typed = useRef(new Set<() => boolean>());
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLSpanElement>(null);
  // The first field, not the X. On a phone the heading, so the keyboard does not cover the form before it is read.
  const first = () =>
    // A choice already made is where the keyboard starts, not the first one offered.
    (!fill && window.matchMedia("(min-width: 40rem)").matches && inside.current?.querySelector<HTMLElement>("fieldset:first-child input[type=radio]:checked")) ||
    (!fill && window.matchMedia("(min-width: 40rem)").matches && inside.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]):not([disabled]), select, textarea, [role=combobox]")) || heading.current || true;

  const modal = useMemo<Modal>(
    () => ({
      guard: (now) => {
        typed.current.add(now);
        return () => typed.current.delete(now);
      },
      close: onClose,
      leave: () => {
        if (![...typed.current].some((now) => now())) return onClose();
        setAsking(true);
        requestAnimationFrame(() => keep.current?.focus());
      },
      asking: asking ? (
        <div role="group" aria-label={w.ask} className="flex w-full flex-wrap items-center justify-between gap-3">
          <p role="alert" className="font-medium">{w.ask}</p>
          <div className="flex gap-2 max-sm:w-full max-sm:*:min-h-11 max-sm:*:flex-1">
            <Button ref={keep} type="button" onClick={() => setAsking(false)}>{w.keep}</Button>
            <Button type="button" color="error" onClick={onClose}>{w.discard}</Button>
          </div>
        </div>
      ) : null,
    }),
    [asking, onClose, w],
  );

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open: boolean) => !open && modal.leave()}>
      <DialogContent initialFocus={first} data-form-modal={fill ? "fill" : ""} className={`flex max-h-[calc(100dvh-3rem)] w-full flex-col gap-0 overflow-hidden p-0 ${WIDTH[size]} has-[[data-form-wide]]:max-w-[1040px]`}>
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-base-300 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span ref={heading} tabIndex={-1} className="outline-none">
              <DialogTitle className="text-xl leading-snug">{title}</DialogTitle>
            </span>
            {sub && <DialogDescription className="text-sm text-secondary">{sub}</DialogDescription>}
          </div>
          <Button type="button" variant="ghost" shape="square" aria-label={w.close} onClick={modal.leave} className="-my-1 -mr-2 shrink-0">
            <X aria-hidden />
          </Button>
        </header>
        <div ref={inside} className="contents">
          <Context value={modal}>{children}</Context>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** What scrolls between the heading and the buttons: `FormSection`s, a line across between them. */
export function FormModalBody({ children }: { children: ReactNode }) {
  return <div className="form-modal-body flex min-h-0 flex-auto flex-col gap-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">{children}</div>;
}

/** The modal's buttons, always in reach: `start` at the left, then Cancel, then the main job. On a phone they share the width. */
export function FormModalFoot({ start, children }: { start?: ReactNode; children: ReactNode }) {
  const modal = use(Context);
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-base-300 bg-base-200 px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6">
      {modal?.asking}
      {/* Hidden, not taken away, so a button that is working keeps its state. */}
      <div className={modal?.asking ? "hidden" : "contents"}>
        {start}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-2 max-sm:flex-auto max-sm:*:min-h-11 max-sm:*:flex-auto">{children}</div>
      </div>
    </footer>
  );
}
