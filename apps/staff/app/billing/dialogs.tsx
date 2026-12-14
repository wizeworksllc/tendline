"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { InvoiceSummary } from "@tendline/contracts";
import { FormDialog, TextAreaField, DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { markEntered, recordPayment } from "./actions";

/** BILL-05: after the lines are typed into the center's eBilling portal. */
export function EnterDialog({ centerId, month, label, summary, today, held }: { centerId: string; month: string; label: string; summary: string; today: string; held: number }) {
  const w = useWords().t.office.billing.enter;
  return (
    <FormDialog
      trigger={<Button color="primary">{w.button}</Button>}
      title={w.title(label)}
      description={w.text(summary)}
      action={markEntered.bind(null, centerId, month)}
      submitLabel={w.button}
    >
      {(v) => (
        <>
          <DateTextField mode="type" label={w.date} name="enteredOn" defaultValue={v?.enteredOn ?? today} required />
          {held > 0 && <p className="text-sm text-secondary">{w.heldStay(held)}</p>}
        </>
      )}
    </FormDialog>
  );
}

/** BILL-06: the payment as it appears on the center's remittance. A second save corrects it. */
export function PaymentDialog({ centerId, month, invoice, today }: { centerId: string; month: string; invoice: InvoiceSummary; today: string }) {
  const { t, f } = useWords();
  const w = t.office.billing.payment;
  const corrected = invoice.paidCents !== null;
  return (
    <FormDialog
      trigger={<Button color={corrected ? undefined : "primary"}>{corrected ? w.correct : w.record}</Button>}
      title={corrected ? w.correctTitle : w.recordTitle}
      description={w.invoiced(f.money(invoice.amountCents))}
      action={recordPayment.bind(null, centerId, month)}
      submitLabel={w.save}
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label={w.amount}
              name="paid"
              inputMode="decimal"
              defaultValue={v?.paid ?? (invoice.paidCents !== null ? (invoice.paidCents / 100).toFixed(2) : (invoice.amountCents / 100).toFixed(2))}
              required
            />
            <DateTextField mode="type" label={w.date} name="paidOn" defaultValue={v?.paidOn ?? invoice.paidOn ?? today} required />
          </div>
          <TextAreaField label={w.note} name="note" defaultValue={v?.note ?? invoice.paymentNote} maxLength={500} rows={2} hint={w.noteHint} />
        </>
      )}
    </FormDialog>
  );
}
