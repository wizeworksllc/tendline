// VISIT-31 (D-153): the month's usage: its addresses and the View filter that shows it. Ids and fixed words only, never a name.
import { usageWords, type Lang } from "@tendline/i18n";
import type { IndexFilter } from "@tendline/ui/index-filters";

const LIST = "/service-logs";
/** One authorization's address: a side panel beside whichever page the link is on (D-152). */
export const openUsageHref = (id: string, month: string) => `${LIST}/usage/${id}?${new URLSearchParams({ month })}`;
/** The list in the Usage view: where closing goes when the panel was opened by its own address. */
export const usageListHref = (month: string | undefined) => `${LIST}?${new URLSearchParams({ show: "usage", ...(month ? { month } : {}) })}`;

/** The first filter of Service logs: the logs, or the month's usage. The choices of one mean nothing in the other. */
export function viewFilter(lang: Lang): IndexFilter {
  const w = usageWords(lang);
  return { key: "show", label: w.show, place: "row", resets: ["page", "view", "result", "who", "staff"], counts: false, options: [{ value: "", label: w.logs }, { value: "usage", label: w.usage }] };
}
