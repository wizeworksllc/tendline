"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@tendline/ui/alerts";
import { useWords } from "@/components/lang";

/** Long enough to read it and reach Open. */
const OPEN_MS = 10_000;

/** The last one shown, so taking its entry back takes the toast too. */
let last: string | null = null;

/**
 * VISIT-19 (D-99), QA-01 (D-100): something sent leaves its list or moves in it, so a toast says it went and opens
 * it. The form that sent it is a modal that closes, and the toast is the app's own, so it stays (D-158).
 */
export function useSentToast(): { show: (said: { title: string; text: string; href: string }) => void; clear: () => void } {
  const { add, close } = useToast();
  const router = useRouter();
  const { t } = useWords();
  const clear = () => {
    if (last) close(last);
    last = null;
  };
  return {
    clear,
    show({ title, text, href }) {
      clear();
      last = add({
        title,
        description: text,
        type: "success",
        timeout: OPEN_MS,
        actionProps: {
          children: t.travel.open,
          onClick: () => {
            clear();
            router.push(href, { scroll: false });
          },
        },
      });
    },
  };
}
