// BILL-07: how private-pay invoices read on screen, in the reader's language
// (NAV-12). Shared by the list, the invoice and the customer pages.
import type { PrivateInvoiceSummary, PrivatePayUnit } from "@tendline/contracts";
import { staffFormat, staffWords, terms, type Lang } from "@tendline/i18n";
import type { Tone } from "@/components/state-label";

export const BASE = "/billing/private-pay";
/** Add customer's Place choice for one that is not on Community partners: its name and address are typed. */
export const NOT_LISTED = "other";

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
export function invoiceState(i: PrivateInvoiceSummary, lang: Lang): { text: string; tone: Tone; note?: string } {
  const w = staffWords(lang).shared.billing;
  const f = staffFormat(lang);
  switch (i.status) {
    case "draft":
      return { text: w.draftNotIssued, tone: "muted" };
    case "issued":
      // D-62: one or two words in the badge; the date or the days late beside it.
      return i.overdue ? { text: w.overdue, tone: "error", note: w.daysLate(i.daysLate) } : { text: w.dueWord, tone: "waiting", note: f.dateShort(i.dueOn!) };
    case "paid": {
      if (i.owedCents === 0) return { text: terms(lang).privateInvoiceStatus.paid, tone: "ok", note: f.dateShort(i.paidOn!) };
      // Paid in part and late is late first: what is left shows as the amount owed.
      if (i.overdue) return { text: w.overdue, tone: "error", note: w.daysLate(i.daysLate) };
      return { text: w.partPaid, tone: "warning", note: w.owed(f.money(i.owedCents)) };
    }
    case "void":
      return { text: w.void, tone: "muted" };
  }
}
