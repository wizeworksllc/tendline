"use client";

import { useEffect, useRef } from "react";

/**
 * A tab row that scrolls sideways on a phone: keep the open tab in the middle, so the reader always sees
 * where they are. Put the ref on an element around the tab list; `current` is the open tab's value.
 * Not scrollIntoView: it stopped short while the page scrolled to the top, and cut off the last tabs.
 */
export function useCenteredTab<T extends HTMLElement = HTMLDivElement>(current: string | undefined) {
  const box = useRef<T>(null);
  useEffect(() => {
    const list = box.current?.querySelector<HTMLElement>('[role="tablist"]');
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab) return;
    const center = () => {
      const offset = tab.getBoundingClientRect().left - list.getBoundingClientRect().left;
      list.scrollLeft += offset - (list.clientWidth - tab.offsetWidth) / 2;
    };
    // Again whenever the list changes width: its scroll arrows appear after the first layout and take
    // 72 px, which pushed the last tab under the right arrow.
    const watch = new ResizeObserver(center);
    watch.observe(list);
    return () => watch.disconnect();
  }, [current]);
  return box;
}
