"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { InvoiceSummary } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { dollars } from "@/lib/format";
import { markEntered, recordPayment } from "./actions";

/** BILL-05: after the lines are typed into the center's eBilling portal. */
export function EnterDialog({ centerId, month, label, summary, today, held }: { centerId: string; month: string; label: string; summary: string; today: string; held: number }) {
  return (
    <FormDialog
      trigger={<Button color="primary">Mark entered</Button>}
      title={`Mark ${label} entered`}
      description={`${summary}. The visits on these lines lock, so the invoice keeps matching them.`}
      action={markEntered.bind(null, centerId, month)}
      submitLabel="Mark entered"
    >
      {(v) => (
        <>
          <TextField label="Date entered in eBilling" name="enteredOn" type="date" defaultValue={v?.enteredOn ?? today} required />
          {held > 0 && (
            <p className="text-sm text-secondary">
              {held === 1 ? "1 held visit stays" : `${held} held visits stay`} off this invoice. Once fixed, enter {held === 1 ? "it" : "them"} in eBilling as a correction.
            </p>
          )}
        </>
      )}
    </FormDialog>
  );
}

/** BILL-06: the payment as it appears on the center's remittance. A second save corrects it. */
export function PaymentDialog({ centerId, month, invoice, today }: { centerId: string; month: string; invoice: InvoiceSummary; today: string }) {
  const corrected = invoice.paidCents !== null;
  return (
    <FormDialog
      trigger={<Button color={corrected ? undefined : "primary"}>{corrected ? "Correct payment" : "Record payment"}</Button>}
      title={corrected ? "Correct the payment" : "Record the payment"}
      description={`Invoiced ${dollars(invoice.amountCents)}.`}
      action={recordPayment.bind(null, centerId, month)}
      submitLabel="Save payment"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Amount paid"
              name="paid"
              inputMode="decimal"
              defaultValue={v?.paid ?? (invoice.paidCents !== null ? (invoice.paidCents / 100).toFixed(2) : (invoice.amountCents / 100).toFixed(2))}
              required
            />
            <TextField label="Date paid" name="paidOn" type="date" defaultValue={v?.paidOn ?? invoice.paidOn ?? today} required />
          </div>
          <TextAreaField label="Note" name="note" defaultValue={v?.note ?? invoice.paymentNote} maxLength={500} rows={2} hint="For example, why the payment is short." />
        </>
      )}
    </FormDialog>
  );
}
