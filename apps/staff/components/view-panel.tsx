"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { overlayWords } from "@tendline/i18n";
import { hostedBack, openInPlace, useHosted } from "@tendline/ui/page-behind";
import { SidePanel } from "@tendline/ui/side-panel";
import { opensPanel } from "@/lib/plain-pages";
import { useWords } from "./lang";
import { useOverPage, usePageAddress } from "./page-behind";

/** Closes the panel a button is in, for a step that ends the work on the record: back to the page behind, or to `back`. */
export function useClosePanel(back: string): () => void {
  const router = useRouter();
  const over = useOverPage();
  return useCallback(() => {
    const to = over ? hostedBack() : back;
    if (to === null) router.back();
    else router.replace(to, { scroll: false });
  }, [over, back, router]);
}

/**
 * D-152: one record to read, beside the page it was opened from. `path` is the record's address. Opened by that
 * address, its page draws the list too, and closing goes to `back`.
 */
export function ViewPanel({ path, back, ...panel }: { path: string; back: string; title: ReactNode; badge?: ReactNode; sub?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const over = useOverPage();
  const now = usePathname();
  const page = usePageAddress();
  const { lang } = useWords();
  const words = useMemo(() => overlayWords(lang), [lang]);
  useHosted(over ? null : back);
  const close = useClosePanel(back);
  const go = useCallback((href: string) => openInPlace(href, (to) => router.replace(to, { scroll: false })), [router]);
  // Another record of the same kind took this one's place, over the page that drew this one.
  if (!over && page.over && now !== path && now.split("/").length === path.split("/").length && now.split("/")[1] === path.split("/")[1]) return null;
  return <SidePanel {...panel} path={path} opens={opensPanel} go={go} words={words} onClose={close} />;
}

/** After a decision or a save: the next address in place of this one, or, with null, back to the page behind. */
export function useMoveOn(): (to: string | null) => void {
  const router = useRouter();
  return useCallback((to) => (to === null ? router.back() : router.replace(to, { scroll: false })), [router]);
}
