import type { Notification } from "@tendline/contracts";
import { shiftDay } from "@/lib/visits";

/** One day's notices under its heading: "today", "yesterday", or the day itself. */
export interface NoticeDay {
  day: string;
  when: "today" | "yesterday" | "earlier";
  items: Notification[];
}

/**
 * PLAT-04: the notices, newest first, cut into days on the reader's clock.
 * The API already sends each notice's time in the reader's zone (D-26).
 */
export function noticeDays(items: readonly Notification[], today: string): NoticeDay[] {
  const yesterday = shiftDay(today, -1);
  const days: NoticeDay[] = [];
  for (const n of items) {
    let last = days.at(-1);
    if (last?.day !== n.at.day) {
      last = { day: n.at.day, when: n.at.day === today ? "today" : n.at.day === yesterday ? "yesterday" : "earlier", items: [] };
      days.push(last);
    }
    last.items.push(n);
  }
  return days;
}
