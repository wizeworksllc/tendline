// A private-pay invoice that is late, to its customer (BILL-07, D-109). Staff
// read these words and send it; the PDF rides along. The email gives the
// number, the due day and what is still owed: never a name, never the work.
import type { Template } from "../render.ts";

export interface InvoiceReminderData {
  number: string;
  /** The day it was due ("2027-03-31"). */
  dueOn: string;
  owedCents: number;
  phone: string | null;
}

export const invoiceReminder: Template<InvoiceReminderData> = {
  id: "invoice-reminder",
  audience: "partner",
  build: (d, w, brand) => ({
    subject: w.invoiceReminder.subject(d.number, brand.name),
    preheader: w.invoiceReminder.preheader,
    blocks: [
      { kind: "heading", text: w.invoiceReminder.heading(d.number) },
      { kind: "paragraph", text: w.invoiceReminder.lede(d.number, w.day(d.dueOn), w.money(d.owedCents)) },
      { kind: "paragraph", text: w.invoiceReminder.attached },
      { kind: "paragraph", text: w.invoiceReminder.ignore },
      { kind: "paragraph", text: w.invoice.ask(d.phone), muted: true },
    ],
    why: w.invoice.why(brand.name),
  }),
};
