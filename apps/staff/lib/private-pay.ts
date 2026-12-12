// BILL-07: how private-pay invoices read on screen, in the reader's language
// (NAV-12). Shared by the list, the invoice and the customer pages.
import type { PrivateInvoiceSummary, PrivatePayUnit } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

export const BASE = "/billing/private-pay";

/** "Invoice 1042", or "Draft" before it has a number. */
export const invoiceName = (i: Pick<PrivateInvoiceSummary, "number">, lang: Lang) => {
  const w = staffWords(lang).shared.billing;
  return i.number === null ? w.invoiceDraft : w.invoice(i.number);
};

/** "1.25 hours", "1 session". */
export const quantityText = (q: number, unit: PrivatePayUnit, lang: Lang) =>
  staffWords(lang).shared.billing.quantity(staffFormat(lang).number(q, 2), unit, q === 1);
/** "$150.00 / hour". */
export const rateText = (cents: number, unit: PrivatePayUnit, lang: Lang) => `${staffFormat(lang).money(cents)} / ${terms(lang).payUnit[unit]}`;

/** Where an invoice stands, as words and a tone for StateLabel. */
export function invoiceState(i: PrivateInvoiceSummary, lang: Lang): { text: string; tone: Tone } {
  const w = staffWords(lang).shared.billing;
  const f = staffFormat(lang);
  switch (i.status) {
    case "draft":
      return { text: w.draftNotIssued, tone: "muted" };
    case "issued":
      return i.overdue ? { text: w.overdueSince(f.dateShort(i.dueOn!)), tone: "error" } : { text: w.due(f.dateShort(i.dueOn!)), tone: "waiting" };
    case "paid": {
      const short = i.amountCents - (i.paidCents ?? 0);
      if (short <= 0) return { text: w.paid(f.dateShort(i.paidOn!)), tone: "ok" };
      return { text: w.paidPart(f.dateShort(i.paidOn!), f.money(short)), tone: i.overdue ? "error" : "warning" };
    }
    case "void":
      return { text: w.void, tone: "muted" };
  }
}
