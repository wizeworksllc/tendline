import { MESSAGE_LATE_DAYS, MESSAGE_TOPICS, MESSAGE_VIEWS, type MessageSort, type WebsiteMessage, type WebsiteMessageList } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { NoticeGroup } from "@tendline/ui/alerts";
import type { IndexFilter } from "@tendline/ui/index-filters";
import type { SortColumn } from "@tendline/ui/list-sort";
import type { Tone } from "@/components/state-label";

export const messagePage = (id: string) => `/messages/${id}`;
/** How many the alert lists; the list has the rest. */
const LATE_SHOWN = 5;

/** What the messages can be sorted by, for the table's column names and a phone's Sort. */
export function messageColumns(lang: Lang): Record<MessageSort, SortColumn<MessageSort>> {
  const w = staffWords(lang).clients.messages;
  return {
    name: { key: "name", label: w.from, holds: "text" },
    about: { key: "about", label: w.message, holds: "text" },
    received: { key: "received", label: w.received, holds: "date" },
    status: { key: "status", label: w.status, holds: "status" },
  };
}

/** D-160: the status, which starts on Waiting, and what the message is about. */
export function messageFilters(counts: WebsiteMessageList["counts"], lang: Lang): IndexFilter[] {
  const w = staffWords(lang).clients.messages;
  return [
    { key: "view", label: w.status, icon: "status", start: "open", options: MESSAGE_VIEWS.map((v) => ({ value: v, label: w[v === "open" ? "waiting" : v], count: counts[v] })) },
    { key: "topic", label: w.about, icon: "show", options: [{ value: "", label: w.anyTopic }, ...MESSAGE_TOPICS.map((x) => ({ value: x, label: terms(lang).messageTopic[x] }))] },
  ];
}

/** D-160: the pill: the messages that have waited MESSAGE_LATE_DAYS or more, the longest first. */
export function lateGroups(late: WebsiteMessageList["late"], lang: Lang): NoticeGroup[] {
  const w = staffWords(lang).clients.messages;
  const f = staffFormat(lang);
  return [
    {
      key: "late",
      tone: "warning",
      title: w.late(late.length, MESSAGE_LATE_DAYS),
      short: w.lateShort(late.length, MESSAGE_LATE_DAYS),
      ids: late.map((m) => m.id),
      items: late.slice(0, LATE_SHOWN).map((m) => ({ id: m.id, title: m.name, text: `${terms(lang).messageTopic[m.topic]} · ${w.waited(f.days(m.waitedDays))}`, act: { label: w.openMessage, href: messagePage(m.id) } })),
      list: { href: "/messages", label: w.lateList },
      over: true,
    },
  ];
}

export function messageState(m: Pick<WebsiteMessage, "waitedDays">, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).clients.messages;
  if (m.waitedDays === null) return { text: w.done, tone: "ok" };
  return { text: w.waiting, tone: m.waitedDays >= MESSAGE_LATE_DAYS ? "warning" : "waiting" };
}
