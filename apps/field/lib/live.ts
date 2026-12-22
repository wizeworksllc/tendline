// What the sidebar says is waiting or running now (NAV-06, NAV-07, NAV-15).
// The layout reads it for the first paint; app/live/route.ts gives it again
// as the person moves between pages, since a layout is not drawn again.
import { navText } from "@tendline/i18n";
import type { MyStatus, NavCounts, WhatsNewCount } from "@tendline/contracts";
import { apiRaw, getBranding } from "./api";
import { getWords } from "./lang";
import type { PlaceCount } from "./places";
import { readerToday } from "./zone";

export interface FieldLive {
  counts: Record<PlaceCount, number>;
  /** The visit or session under way: its words and the minutes so far. */
  underWay: { label: string; minutes: number } | null;
  /** "On call until 8:00 PM", during the person's own shift. */
  onCall: string | null;
  /** REL-18: changes in the app this person has not read. */
  whatsNew: WhatsNewCount | null;
}

const NOTHING: FieldLive = { counts: { tasks: 0, notices: 0, serviceLogs: 0, messages: 0 }, underWay: null, onCall: null, whatsNew: null };

/** Never fails a page: a count that cannot load shows nothing. */
export async function fieldLive(): Promise<FieldLive> {
  const [navRes, statusRes, today, branding, { lang, f }] = await Promise.all([
    apiRaw("/me/nav-counts?app=field").catch(() => null),
    apiRaw("/me/status").catch(() => null),
    readerToday(),
    getBranding(),
    getWords(),
  ]);
  if (!navRes?.ok || !statusRes?.ok) return NOTHING;
  const nav = (await navRes.json()) as NavCounts;
  const status = (await statusRes.json()) as MyStatus;
  const word = (key: Parameters<typeof navText>[0]) => navText(key, lang, branding?.terminology);
  return {
    counts: { tasks: nav.tasks ?? 0, notices: nav.notices ?? 0, serviceLogs: status.serviceLogs, messages: nav.staffMessages ?? 0 },
    underWay: status.underWay && { label: word(status.underWay.kind === "visit" ? "visitUnderWay" : "sessionUnderWay"), minutes: status.underWay.minutes },
    onCall: nav.onCallUntil ? `${word("onCallUntil")} ${f.when(nav.onCallUntil, today)}` : null,
    whatsNew: nav.whatsNew ?? null,
  };
}
