// A private-pay invoice to its customer (BILL-07). The PDF rides along as an
// attachment; the email gives the number, the amount and when it is due.
import type { Template } from "../render.ts";

export interface InvoiceData {
  number: string;
  amountCents: number;
  /** The day it is due ("2027-03-31"), for an invoice with nothing paid. */
  dueOn: string | null;
  /** What is left to pay, once something is paid. */
  balanceCents: number | null;
  phone: string | null;
}

export const invoice: Template<InvoiceData> = {
  id: "invoice",
  audience: "partner",
  build: (d, w, brand) => ({
    subject: w.invoice.subject(d.number, brand.name),
    preheader: w.invoice.preheader,
    blocks: [
      { kind: "heading", text: w.invoice.heading(d.number) },
      { kind: "paragraph", text: w.invoice.lede },
      {
        kind: "rows",
        rows: [
          [w.invoice.amount, w.money(d.amountCents)],
          ...(d.balanceCents !== null ? [[w.invoice.balance, w.money(d.balanceCents)] as [string, string]] : d.dueOn ? [[w.invoice.due, w.day(d.dueOn)] as [string, string]] : []),
        ],
      },
      { kind: "paragraph", text: w.invoice.ask(d.phone), muted: true },
    ],
    why: w.invoice.why(brand.name),
  }),
};
