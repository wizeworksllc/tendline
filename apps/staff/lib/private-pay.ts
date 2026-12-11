// BILL-07: how private-pay invoices read on screen. Shared by the list, the invoice and the customer pages.
import type { PrivateInvoiceSummary, PrivatePayUnit } from "@tendline/contracts";
import type { Tone } from "@/components/state-label";
import { dollars, formatShortDay } from "./format";
import { words } from "./words";

export const BASE = "/billing/private-pay";

/** "Invoice 1042", or "Draft" before it has a number. */
export const invoiceName = (i: Pick<PrivateInvoiceSummary, "number">) => (i.number === null ? "Draft" : `Invoice ${i.number}`);

const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
/** "1.25 hours", "1 session". */
export const quantityText = (q: number, unit: PrivatePayUnit) => `${quantity.format(q)} ${words.payUnit[unit]}${q === 1 ? "" : "s"}`;
/** "$150.00 / hour". */
export const rateText = (cents: number, unit: PrivatePayUnit) => `${dollars(cents)} / ${words.payUnit[unit]}`;

/** Where an invoice stands, as words and a tone for StateLabel. */
export function invoiceState(i: PrivateInvoiceSummary): { text: string; tone: Tone } {
  switch (i.status) {
    case "draft":
      return { text: "Draft, not issued", tone: "muted" };
    case "issued":
      return i.overdue ? { text: `Overdue since ${formatShortDay(i.dueOn!)}`, tone: "error" } : { text: `Due ${formatShortDay(i.dueOn!)}`, tone: "waiting" };
    case "paid": {
      const short = i.amountCents - (i.paidCents ?? 0);
      return short > 0 ? { text: `Paid ${formatShortDay(i.paidOn!)}, ${dollars(short)} short`, tone: "warning" } : { text: `Paid ${formatShortDay(i.paidOn!)}`, tone: "ok" };
    }
    case "void":
      return { text: "Void", tone: "muted" };
  }
}
