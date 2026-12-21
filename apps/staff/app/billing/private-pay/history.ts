// BILL-07 (D-109): what happened to an invoice, oldest first. Pure, so the test
// can hold made-up data.
import type { PrivateInvoiceDetail } from "@tendline/contracts";
import { staffFormat, staffWords, type Lang } from "@tendline/i18n";

export interface HistoryLine {
  key: string;
  day: string;
  title: string;
  note: string | null;
  late?: boolean;
}

/** Things of the same day keep this order: issued, emailed, paid, late, void. */
export function historyOf(i: PrivateInvoiceDetail, lang: Lang): HistoryLine[] {
  const w = staffWords(lang).office.invoice.events;
  const f = staffFormat(lang);
  const who = (by: string | null) => (by ? w.by(by) : null);
  const lines: HistoryLine[] = [
    ...(i.issuedOn ? [{ key: "issued", day: i.issuedOn, title: w.issued, note: who(i.issuedBy) }] : []),
    ...i.emails.map((e) => ({ key: e.id, day: e.on, title: w[e.kind], note: w.to(e.to) })),
    ...i.payments.map((p) => ({ key: p.id, day: p.paidOn, title: w.payment(f.money(p.amountCents)), note: p.note })),
    ...(i.overdue ? [{ key: "overdue", day: i.dueOn!, title: w.overdue, note: null, late: true }] : []),
    ...(i.voidedOn ? [{ key: "void", day: i.voidedOn, title: w.void, note: i.voidReason }] : []),
  ];
  return lines.sort((a, b) => a.day.localeCompare(b.day));
}
