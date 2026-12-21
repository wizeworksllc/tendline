// BILL-07 (D-109): what the Private pay page lists in To do. Pure, so the test
// can hold made-up data.
import type { PrivateInvoiceSummary, PrivatePayOverview } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";
import type { ActLine } from "@/components/act-list";
import { BASE, invoiceName } from "@/lib/private-pay";

/** Finished sessions on no invoice, every customer together. */
export const unbilledTotal = (p: Pick<PrivatePayOverview, "unbilled">) => ({
  sessions: p.unbilled.reduce((n, u) => n + u.sessionIds.length, 0),
  cents: p.unbilled.reduce((n, u) => n + u.amountCents, 0),
});

/** A late invoice: what is owed, for how long, and the reminder to send, or the invoice to open. */
export function lateLine(i: PrivateInvoiceSummary, remind: boolean, lang: Lang): ActLine {
  const w = staffWords(lang).office.privatePay.todo;
  const f = staffFormat(lang);
  return {
    key: `overdue-${i.id}`,
    label: invoiceName(i, lang),
    text: [w.owes(i.customer.name, f.money(i.owedCents), i.paidCents !== null), w.late(i.daysLate), i.remindedOn && w.reminded(f.dateShort(i.remindedOn))].filter(Boolean).join(" "),
    act: remind ? w.remind : staffWords(lang).office.billing.home.todo.openInvoice,
    href: remind ? `${BASE}/${i.id}?remind=1` : `${BASE}/${i.id}`,
  };
}

/**
 * The most overdue invoice first, then finished work nobody billed, then drafts
 * to issue. A reader who may bill gets "Send reminder" when the customer has an
 * email; anyone else opens the invoice. open: the open invoices, in any view.
 */
export function payTodo(p: Pick<PrivatePayOverview, "unbilled" | "customers">, open: PrivateInvoiceSummary[], may: { bill: boolean }, lang: Lang): ActLine[] {
  const w = staffWords(lang).office.privatePay.todo;
  const b = staffWords(lang).office.billing.home.todo;
  const f = staffFormat(lang);
  const emails = new Set(p.customers.filter((c) => c.email).map((c) => c.id));
  const late = open.filter((x) => x.overdue).sort((x, y) => y.daysLate - x.daysLate);
  const out = late.map((i) => lateLine(i, may.bill && emails.has(i.customer.id), lang));
  const left = unbilledTotal(p);
  if (left.sessions) out.push({ key: "unbilled", label: w.notBilled, text: w.notBilledText(left.sessions, f.money(left.cents)), act: b.see, href: "#not-billed" });
  for (const i of open.filter((x) => x.status === "draft")) {
    out.push({ key: `draft-${i.id}`, label: b.draft, text: b.draftText(i.customer.name, f.money(i.amountCents)), act: may.bill ? b.finish : b.openInvoice, href: `${BASE}/${i.id}` });
  }
  return out;
}
