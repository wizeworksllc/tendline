"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, type ReactNode } from "react";
import { SidePanel } from "@tendline/ui/side-panel";
import { useWords } from "./lang";

/**
 * D-148: a service log's panel. `back` null: it was opened over a page, so closing goes back to that page as it was.
 * Else it was opened by its own address, over the list, and closing goes to `back`.
 */
export function LogPanel({ back, ...panel }: { back: string | null; title: ReactNode; badge?: ReactNode; sub?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const { t } = useWords();
  const w = t.shared.form;
  const words = useMemo(() => ({ close: t.common.close, ask: w.discardAsk, keep: w.keepEditing, discard: w.discard }), [t, w]);
  const close = useCallback(() => (back === null ? router.back() : router.replace(back, { scroll: false })), [back, router]);
  return <SidePanel {...panel} words={words} onClose={close} />;
}

/** After a decision or a save: the next address in place of this one, or, with null, back to the page behind. */
export function useMoveOn(): (to: string | null) => void {
  const router = useRouter();
  return useCallback((to) => (to === null ? router.back() : router.replace(to, { scroll: false })), [router]);
}
