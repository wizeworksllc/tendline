"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { overlayWords, type Lang } from "@tendline/i18n";
import { FormModal } from "@tendline/ui/form-modal";

/** D-152: a page that asks for something, drawn as a modal. Its layout draws the page behind it, and closing goes to `back`. */
export function PageModal({ back, lang, ...modal }: { back: string; lang: Lang; title: ReactNode; sub?: ReactNode; size?: "short" | "long"; children: ReactNode }) {
  const router = useRouter();
  const words = useMemo(() => overlayWords(lang), [lang]);
  const close = useCallback(() => router.replace(back, { scroll: false }), [back, router]);
  return <FormModal {...modal} words={words} onClose={close} />;
}
