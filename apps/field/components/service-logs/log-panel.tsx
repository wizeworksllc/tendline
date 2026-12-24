"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import { SidePanel } from "@tendline/ui/side-panel";
import { useWords } from "@/components/lang";

/** How the log's own saves stand: said at the foot, beside Submit visit. */
export type LogSaving = { state: "idle" | "saving" } | { state: "saved"; at: string } | { state: "failed"; error: string };
const SavingContext = createContext<[LogSaving, (s: LogSaving) => void]>([{ state: "idle" }, () => {}]);
export const useLogSaving = () => use(SavingContext);

/** "14:04", on the phone's or computer's own clock. */
export const clockNow = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/**
 * D-148: a service log's panel. `back` null: it was opened over a page, so closing goes back to that page as it was.
 * Else it was opened by its own address, over the list, and closing goes to `back`.
 */
export function LogPanel({ back, ...panel }: { back: string | null; title: ReactNode; badge?: ReactNode; sub?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const { t } = useWords();
  const w = t.checkout;
  const words = useMemo(() => ({ close: w.close, ask: w.discard.ask, keep: w.discard.keep, discard: w.discard.discard }), [w]);
  const close = useCallback(() => (back === null ? router.back() : router.replace(back, { scroll: false })), [back, router]);
  const saving = useState<LogSaving>({ state: "idle" });
  return (
    <SavingContext value={saving}>
      <SidePanel {...panel} words={words} onClose={close} />
    </SavingContext>
  );
}
