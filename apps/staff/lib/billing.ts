// Words for the billing screens (BILL-01 to BILL-06): month names, where a
// center's month stands, and what to do about each held visit. In the
// reader's language (NAV-12).
import type { BillingCenterMonth, HeldLine } from "@tendline/contracts";
import { LOCALES, staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import { clientInitials, listName } from "./clients";
import type { Tone } from "@/components/state-label";

/** "2026-11" → "November" · "noviembre". */
export const monthShort = (month: string, lang: Lang) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(LOCALES[lang], { month: "long", timeZone: "UTC" });

/** "2026-01" → "2025-12". */
export const previousMonthOf = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};

/** The months shown as tabs, newest first. */
export function monthTabs(current: string, count: number): string[] {
  const out = [current];
  while (out.length < count) out.push(previousMonthOf(out.at(-1)!));
  return out;
}

/**
 * Where a center's month stands: a badge word, a tone, and the date that goes with it as a note (D-62).
 * `brief` leaves out the date when it shows beside it already.
 */
export function centerState(c: BillingCenterMonth, lang: Lang, brief = false): { text: string; tone: Tone; note?: string } {
  const w = staffWords(lang).shared.billing;
  const k = terms(lang).billingState;
  const f = staffFormat(lang);
  const i = c.invoice;
  if (i?.paidCents != null) {
    const short = i.amountCents - i.paidCents;
    if (short > 0) return { text: w.paidShort(f.money(short)), tone: "warning" };
    return brief ? { text: k.paid, tone: "ok" } : { text: k.paid, tone: "ok", note: f.dateShort(i.paidOn!) };
  }
  if (i) return brief ? { text: w.awaitingPayment, tone: "muted" } : { text: k.entered, tone: "muted", note: f.dateShort(i.enteredOn) };
  // A month with nothing to enter does not wait for its layout to be checked.
  if (c.state === "ready" && !c.lines) return { text: w.nothingToBill, tone: "muted" };
  if (c.lines && !c.center.layoutChecked) return { text: w.checkLayout, tone: "warning" };
  if (c.state === "ready") {
    // The count is in the Held column beside it.
    return c.held ? { text: w.someHeld, tone: "warning" } : { text: k.ready, tone: "ok" };
  }
  return { text: w.draft, tone: "muted" };
}

/** What the reader may open, so a held visit links only to a page that lets them fix it. */
export interface HeldMay {
  approve: boolean;
  visits: boolean;
  authorizations: boolean;
  settings: boolean;
}

/** BILL-03: a held visit, why, and the link that fixes it (none when the reader's role can't open that page). */
export function heldDetail(
  h: HeldLine,
  lang: Lang,
  withName: "initials" | "full" = "initials",
  may: HeldMay = { approve: true, visits: true, authorizations: true, settings: true },
): { title: string; text: string; href: string | null; action: string | null } {
  const w = staffWords(lang).shared.billing.held;
  const f = staffFormat(lang);
  // The name rule (CLIENT-01): full names as "Last, First", the same as Today and Approvals.
  const who = withName === "full" ? listName(h.client) : clientInitials(h.client);
  const title = `${who} · ${f.dateShort(h.day)} · ${f.units(h.units, "15min")}`;
  const client = `/individuals/${h.client.id}`;
  switch (h.reason) {
    case "not_approved":
      if (!may.approve) return { title, text: h.visitStatus === "sent_back" ? w.sentBack : `${w.waiting} ${w.reviewerFixes}`, href: null, action: null };
      return h.visitStatus === "sent_back"
        ? { title, text: w.sentBack, href: `/approvals?view=sent_back&visit=${h.visitId}`, action: w.openVisit }
        : { title, text: w.waiting, href: `/approvals?visit=${h.visitId}`, action: w.reviewVisit };
    case "outside_dates":
      return h.day > h.authorization.endDate
        ? { title, text: w.authEnded(h.authorization.number, f.dateShort(h.authorization.endDate)), href: client, action: may.authorizations ? w.fixAuthorization : w.openClient }
        : { title, text: w.authStarts(h.authorization.number, f.dateShort(h.authorization.startDate)), href: client, action: may.authorizations ? w.fixAuthorization : w.openClient };
    case "over_units":
      return { title, text: w.overUnits(h.authorization.number), href: client, action: w.openClient };
    case "no_rate":
      if (!may.settings) return { title, text: `${w.noRate(f.dateShort(h.day))}. ${w.officeSetsRates}`, href: null, action: null };
      return { title, text: w.noRate(f.dateShort(h.day)), href: `/regional-centers/${h.center.id}`, action: w.setRate };
    case "after_entry":
      return may.visits ? { title, text: w.afterEntry, href: `/visits/${h.visitId}`, action: w.openVisit } : { title, text: w.afterEntry, href: null, action: null };
  }
}

/** "1,184" or "105.75": units without trailing zeros. */
export const unitsText = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
