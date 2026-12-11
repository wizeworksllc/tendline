// Words for the billing screens (BILL-01 to BILL-06): month names, where a
// center's month stands, and what to do about each held visit.
import type { BillingCenterMonth, HeldLine } from "@tendline/contracts";
import { clientInitials } from "./clients";
import { dollars, formatShortDay } from "./format";
import type { Tone } from "@/components/state-label";
import { words } from "./words";

const monthName = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const monthOnly = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });

/** "2026-11" → "November 2026". */
export const monthLabel = (month: string) => monthName.format(new Date(`${month}-01T00:00:00Z`));
/** "2026-11" → "November". */
export const monthShort = (month: string) => monthOnly.format(new Date(`${month}-01T00:00:00Z`));

/** The months shown as tabs, newest first. */
export function monthTabs(current: string, count: number): string[] {
  const out = [current];
  while (out.length < count) {
    const [y, m] = out.at(-1)!.split("-").map(Number) as [number, number];
    out.push(m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`);
  }
  return out;
}

/** Where a center's month stands, as words and a tone. `brief` leaves out the entry date when it shows beside it. */
export function centerState(c: BillingCenterMonth, brief = false): { text: string; tone: Tone } {
  const i = c.invoice;
  if (i?.paidCents != null) {
    const short = i.amountCents - i.paidCents;
    return short > 0
      ? { text: `Paid ${formatShortDay(i.paidOn!)}, ${dollars(short)} short`, tone: "warning" }
      : { text: `Paid ${formatShortDay(i.paidOn!)}`, tone: "ok" };
  }
  if (i) return { text: brief ? "Awaiting payment" : `Entered ${formatShortDay(i.enteredOn)}, awaiting payment`, tone: "muted" };
  if (!c.center.layoutChecked) return { text: "Needs a sample invoice", tone: "warning" };
  if (c.state === "ready") {
    if (!c.lines) return { text: "Nothing to bill", tone: "muted" };
    return c.held ? { text: `Ready, ${c.held} held`, tone: "warning" } : { text: words.billingState.ready, tone: "ok" };
  }
  return { text: "Draft, updates as visits are approved", tone: "muted" };
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** BILL-03: a held visit, why, and the link that fixes it. */
export function heldDetail(h: HeldLine, withName: "initials" | "full" = "initials") {
  const who = withName === "full" ? `${h.client.firstName} ${h.client.lastName}` : clientInitials(h.client);
  const title = `${who} · ${formatShortDay(h.day)} · ${plural(h.units, "unit")}`;
  const client = `/clients/${h.client.id}`;
  switch (h.reason) {
    case "not_approved":
      return h.visitStatus === "sent_back"
        ? { title, text: "Sent back to the consultant. It bills once it is approved.", href: `/approvals?view=sent_back&visit=${h.visitId}`, action: "Open visit" }
        : { title, text: "Waiting for review. It bills once it is approved.", href: `/approvals?visit=${h.visitId}`, action: "Review visit" };
    case "outside_dates":
      return h.day > h.authorization.endDate
        ? { title, text: `Authorization ${h.authorization.number} ended ${formatShortDay(h.authorization.endDate)}`, href: client, action: "Fix authorization" }
        : { title, text: `Authorization ${h.authorization.number} starts ${formatShortDay(h.authorization.startDate)}`, href: client, action: "Fix authorization" };
    case "over_units":
      return { title, text: `Over the units on authorization ${h.authorization.number}. Ask the Regional Center for more units.`, href: client, action: "Open client" };
    case "no_rate":
      return { title, text: `No rate is set for this service on ${formatShortDay(h.day)}`, href: `/settings/regional-centers/${h.center.id}`, action: "Set the rate" };
    case "after_entry":
      return { title, text: "Approved after the month was entered. Add it in eBilling as a correction.", href: `/visits/${h.visitId}`, action: "Open visit" };
  }
}

/** "1,184" or "105.75": units without trailing zeros. */
export const unitsText = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
