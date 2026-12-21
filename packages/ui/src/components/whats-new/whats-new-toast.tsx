"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@wizeworks/silicaui-react";
import type { WhatsNewCount } from "@tendline/contracts";
import { whatsNewWords, type Lang } from "@tendline/i18n";

/** The newest release this device has said "Tendline was updated" about. */
const SHOWN = "tendline:whats-new";
const TOAST_MS = 10_000;

/** The button goes on its own line: beside the words, it squeezes them into a narrow column. */
const BUTTON_BELOW = "flex-wrap [&>.toast-content]:basis-[calc(100%-2.5rem)] [&>.toast-action]:order-last [&>.toast-action]:ms-0";

/** True once for each release on this device. */
export function firstTime(version: string): boolean {
  try {
    if (localStorage.getItem(SHOWN) === version) return false;
    localStorage.setItem(SHOWN, version);
    return true;
  } catch (e) {
    // Storage turned off (a DOMException): the menu's count says it instead, or this would show on every page.
    if (!(e instanceof DOMException)) throw e;
    return false;
  }
}

/**
 * REL-18: after a release with changes for this person, one toast says so, once
 * on each device. `quiet` holds it back on a page that must not be covered,
 * such as a crisis call; it shows on the next page instead.
 */
export function WhatsNewToast({ news, lang, quiet, onSee }: { news: WhatsNewCount | null; lang: Lang; quiet: boolean; onSee: () => void }) {
  const toast = useToast();
  // useToast gives a new object on every render: adding a toast must not run this again.
  const latest = useRef({ toast, onSee });
  useEffect(() => {
    latest.current = { toast, onSee };
  }, [toast, onSee]);
  const version = news?.version;
  const count = news?.count ?? 0;
  useEffect(() => {
    if (!version || quiet || !firstTime(version)) return;
    const w = whatsNewWords(lang);
    const id = latest.current.toast.add({
      title: w.updatedTitle,
      description: w.updatedText(count),
      timeout: TOAST_MS,
      data: { className: BUTTON_BELOW },
      actionProps: {
        children: w.see,
        onClick: () => {
          latest.current.toast.close(id);
          latest.current.onSee();
        },
      },
    });
  }, [version, count, lang, quiet]);
  return null;
}
