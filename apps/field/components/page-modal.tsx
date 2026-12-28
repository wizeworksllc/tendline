"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { overlayWords } from "@tendline/i18n";
import { FormModal } from "@tendline/ui/form-modal";
import { useWords } from "./lang";
import { useOverPage } from "./page-behind";

/**
 * D-152: a page that adds or changes something, drawn as a modal. Pressed on a page, it is over that page and
 * closing goes back to it. Opened by its own address, its layout draws the page behind it, and closing goes to `back`.
 */
export function PageModal({ back, ...modal }: { back: string; title: ReactNode; sub?: ReactNode; size?: "short" | "wide" | "long"; /** The whole screen on a phone. */ fill?: boolean; children: ReactNode }) {
  const router = useRouter();
  const over = useOverPage();
  const { lang } = useWords();
  const now = usePathname();
  const [own] = useState(now);
  const words = useMemo(() => overlayWords(lang), [lang]);
  const close = useCallback(() => (over ? router.back() : router.replace(back, { scroll: false })), [over, back, router]);
  // The router keeps the last modal while a panel opens in its place.
  if (now !== own) return null;
  return <FormModal {...modal} words={words} onClose={close} />;
}
