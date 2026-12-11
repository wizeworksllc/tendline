"use client";

import { useState, useTransition } from "react";
import { Button, Checkbox } from "@wizeworks/silicaui-react";
import type { CustomerDetail, CustomerOption, CustomerRateOut, PrivateInvoiceDetail } from "@tendline/contracts";
import { Mail, Pencil, Plus, Send, Trash2 } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { ChoiceField, FormDialog, picked, TextAreaField, TextField } from "@/components/form-dialog";
import { dollars, formatDay } from "@/lib/format";
import { invoiceName, rateText } from "@/lib/private-pay";
import { words } from "@/lib/words";
import { useWords } from "@/components/lang";
import {
  addLine,
  addSessions,
  addRate,
  createCustomer,
  createInvoice,
  deleteInvoice,
  emailInvoice,
  issueInvoice,
  recordPayment,
  removeLine,
  removeRate,
  setCustomerActive,
  updateCustomer,
  updateMemo,
  voidInvoice,
} from "./actions";

/** BILL-07: start a draft for a customer. */
export function NewInvoiceDialog({ customers, customerId }: { customers: CustomerOption[]; customerId?: string }) {
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          New invoice
        </Button>
      }
      title="New invoice"
      description="It starts as a draft. Add the work done, then issue it."
      action={createInvoice}
      submitLabel="Start draft"
      size="sm"
    >
      {(v) => (
        <>
          <ChoiceField label="Customer" name="customerId" options={Object.fromEntries(customers.map((c) => [c.id, c.name]))} defaultValue={v?.customerId ?? customerId ?? customers[0]!.id} />
          <TextField label="What it is for" name="memo" defaultValue={v?.memo} maxLength={200} hint="Printed under the number, for example: January staff training." />
        </>
      )}
    </FormDialog>
  );
}

/** BILL-07: the customer's details. A new customer goes to its page next, to add rates. */
export function CustomerDialog({ customer }: { customer?: CustomerDetail }) {
  const editing = Boolean(customer);
  return (
    <FormDialog
      trigger={
        editing ? (
          <Button>
            <Pencil aria-hidden />
            Edit details
          </Button>
        ) : (
          <Button color="primary">
            <Plus aria-hidden />
            Add customer
          </Button>
        )
      }
      title={editing ? `Edit ${customer!.name}` : "Add a customer"}
      description={editing ? undefined : "A facility or agency that pays for consulting or training itself. Add its rates next."}
      action={editing ? updateCustomer.bind(null, customer!.id) : createCustomer}
      submitLabel={editing ? "Save details" : "Add customer"}
      size="lg"
    >
      {(v) => (
        <>
          <TextField label="Name" name="name" defaultValue={v?.name ?? customer?.name} maxLength={200} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Contact" name="contactName" defaultValue={v?.contactName ?? customer?.contactName} maxLength={200} hint="Who invoices are addressed to." />
            <TextField label="Invoice email" name="email" type="email" defaultValue={v?.email ?? customer?.email} maxLength={254} hint="Where issued invoices are emailed." />
            <TextField label="Phone" name="phone" type="tel" defaultValue={v?.phone ?? customer?.phone} maxLength={20} />
            <TextField label="Days to pay" name="termsDays" inputMode="numeric" defaultValue={v?.termsDays ?? String(customer?.termsDays ?? 30)} required hint="From the invoice date. 0 means due on receipt." />
          </div>
          <TextField label="Street address" name="addressLine" defaultValue={v?.addressLine ?? customer?.addressLine} maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,2fr)]">
            <TextField label="City" name="city" defaultValue={v?.city ?? customer?.city} maxLength={100} />
            <TextField label="State" name="state" defaultValue={v?.state ?? customer?.state ?? "CA"} maxLength={2} />
            <TextField label="ZIP code" name="zip" inputMode="numeric" defaultValue={v?.zip ?? customer?.zip} maxLength={10} />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** Stop or start billing a customer. Their invoices stay. */
export function ActiveButton({ customer }: { customer: CustomerDetail }) {
  if (!customer.active) {
    return (
      <ConfirmButton
        trigger={(open) => <Button onClick={open}>Make active</Button>}
        title={`Make ${customer.name} active?`}
        lines={[{ tone: "main", result: "They can be billed again", detail: "New invoices can be made for them." }]}
        confirmLabel="Make active"
        pendingLabel="Saving…"
        cancelLabel="Keep inactive"
        run={() => setCustomerActive(customer.id, true)}
      />
    );
  }
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button variant="ghost" onClick={open}>
          Make inactive
        </Button>
      )}
      title={`Make ${customer.name} inactive?`}
      lines={[
        { tone: "main", result: "No new invoices", detail: "They leave the customer list for new invoices." },
        { tone: "none", result: "Their invoices stay", detail: "Open invoices can still be paid or voided." },
      ]}
      confirmLabel="Make inactive"
      pendingLabel="Saving…"
      cancelLabel="Keep active"
      run={() => setCustomerActive(customer.id, false)}
    />
  );
}

/** BILL-07: a rate for a service. The first one can start any day; a change starts after today. */
export function RateDialog({ customerId, today, hasRates }: { customerId: string; today: string; hasRates: boolean }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm">
          <Plus aria-hidden />
          Add a rate
        </Button>
      }
      title="Add a rate"
      description={hasRates ? "Lines use the rate in effect on their date. To change a service's rate, add a new one that starts after today. Issued invoices keep their rate." : "Lines on invoices use the rate in effect on their date."}
      action={addRate.bind(null, customerId)}
      submitLabel="Save rate"
      size="sm"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Service" name="service" options={{ consulting: words.service.consulting, training: words.service.training }} defaultValue={v?.service ?? "consulting"} />
            <ChoiceField label="Billed by" name="unit" options={{ hour: "The hour", session: "The session" }} defaultValue={v?.unit ?? "hour"} />
            <TextField label="Rate" name="rate" inputMode="decimal" defaultValue={v?.rate} required hint="In dollars, for example 150.00" />
            <TextField label="Starts" name="effectiveFrom" type="date" defaultValue={v?.effectiveFrom ?? today} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

export function RemoveRateButton({ customerId, rate }: { customerId: string; rate: CustomerRateOut }) {
  const { lang } = useWords();
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button size="sm" variant="ghost" onClick={open}>
          Remove
        </Button>
      )}
      title={`Remove the ${words.service[rate.service].toLowerCase()} rate from ${formatDay(rate.effectiveFrom)}?`}
      lines={[
        { tone: "main", result: "The rate is removed", detail: `${rateText(rate.rateCents, rate.unit, lang)} will not start.` },
        { tone: "none", result: "Nothing else changes", detail: "It has not started, so no invoice uses it." },
      ]}
      confirmLabel="Remove rate"
      pendingLabel="Removing…"
      cancelLabel="Keep it"
      run={() => removeRate(customerId, rate.id)}
    />
  );
}

export function MemoDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="ghost">
          <Pencil aria-hidden />
          {invoice.memo ? "Edit" : "Add what it is for"}
        </Button>
      }
      title="What the invoice is for"
      action={updateMemo.bind(null, invoice.id)}
      submitLabel="Save"
      size="sm"
    >
      {(v) => <TextField label="What it is for" name="memo" defaultValue={v?.memo ?? invoice.memo} maxLength={200} hint="Printed under the number. Never a client's name." />}
    </FormDialog>
  );
}

/** BILL-07: a line of work on a draft, at the customer's rate on its date. */
export function LineDialog({ invoice, primary }: { invoice: PrivateInvoiceDetail; primary: boolean }) {
  const services = [...new Set(invoice.rates.map((r) => r.service))];
  return (
    <FormDialog
      trigger={
        <Button color={primary ? "primary" : undefined}>
          <Plus aria-hidden />
          Add line
        </Button>
      }
      title="Add a line"
      description={`Priced at ${invoice.customer.name}'s rate on the date of the work.`}
      action={addLine.bind(null, invoice.id)}
      submitLabel="Add line"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Date of the work" name="day" type="date" defaultValue={v?.day ?? invoice.today} required />
            <ChoiceField label="Service" name="service" options={Object.fromEntries(services.map((s) => [s, words.service[s]]))} defaultValue={v?.service ?? services[0]!} />
          </div>
          <TextField label="Description" name="description" defaultValue={v?.description} maxLength={300} required hint="What was done, for example: Positive behavior support training, 8 staff. Never a client's name." />
          <TextField label="Quantity" name="quantity" inputMode="decimal" defaultValue={v?.quantity} required hint="Hours or sessions, as the rate is billed. For example 1.5" />
        </>
      )}
    </FormDialog>
  );
}

const hours = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`);

/** VISIT-10: bill done facility sessions, one line each, by the hours from check-in to check-out. */
export function SessionsDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const n = invoice.sessions.length;
  return (
    <FormDialog
      trigger={<Button size="sm">Add {n === 1 ? "the session" : `${n} sessions`}</Button>}
      title="Bill facility sessions"
      description={`Done sessions at ${invoice.customer.name}'s facilities. Each becomes a line at the customer's rate on its day. A session billed by the hour uses the time from check-in to check-out.`}
      action={addSessions.bind(null, invoice.id)}
      submitLabel="Add to invoice"
      size="lg"
    >
      {(v) => {
        const sent = v ? picked(v.ids) : null;
        return (
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Sessions to bill</legend>
            {invoice.sessions.map((s) => (
              <Checkbox key={s.id} name="ids" value={s.id} defaultChecked={sent ? sent.includes(s.id) : true} color="primary" className="items-start">
                <span className="flex flex-col">
                  <span className="font-semibold">{formatDay(s.day)} · {s.facility}</span>
                  <span className="text-secondary">
                    {words.service[s.service]}{s.topic ? `: ${s.topic}` : ""} · {s.staff} · {hours(s.minutes)}
                  </span>
                </span>
              </Checkbox>
            ))}
          </fieldset>
        );
      }}
    </FormDialog>
  );
}

/** Take a line off a draft. It can be added again. */
export function RemoveLineButton({ invoiceId, lineId, label }: { invoiceId: string; lineId: string; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-end gap-1">
      <Button size="sm" variant="ghost" aria-label={`Remove ${label}`} disabled={pending} onClick={() => start(async () => setError(await removeLine(invoiceId, lineId)))}>
        <Trash2 aria-hidden />
        <span className="max-sm:sr-only">{pending ? "Removing…" : "Remove"}</span>
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

export function DeleteDraftButton({ invoice }: { invoice: PrivateInvoiceDetail }) {
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button variant="ghost" onClick={open}>
          <Trash2 aria-hidden />
          Delete draft
        </Button>
      )}
      title={`Delete this draft for ${invoice.customer.name}?`}
      lines={[
        { tone: "main", result: "The draft and its lines are removed", detail: "It was never issued, so no number is used." },
        { tone: "none", result: "Nothing else changes", detail: "The customer and its rates stay." },
      ]}
      confirmLabel="Delete draft"
      pendingLabel="Deleting…"
      cancelLabel="Keep it"
      run={() => deleteInvoice(invoice.id)}
    />
  );
}

/** BILL-07: issue the draft. Its lines lock and it takes the next number. */
export function IssueDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const email = invoice.customer.email;
  const terms = invoice.customer.termsDays;
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Send aria-hidden />
          Issue invoice
        </Button>
      }
      title={`Issue ${dollars(invoice.amountCents)} to ${invoice.customer.name}`}
      description={`It takes the next invoice number and its lines lock. It is due ${terms === 0 ? "on receipt" : `${terms} days after the invoice date`}. To change it after, void it and make a new one.`}
      action={issueInvoice.bind(null, invoice.id)}
      submitLabel="Issue invoice"
      size="sm"
    >
      {(v) => (
        <>
          <TextField label="Invoice date" name="issuedOn" type="date" defaultValue={v?.issuedOn ?? invoice.today} required />
          {email ? (
            <Checkbox name="email" defaultChecked={v ? v.email === "on" : true} color="primary">
              Email the PDF to {email}
            </Checkbox>
          ) : (
            <p className="text-sm text-secondary">{invoice.customer.name} has no invoice email. Download the PDF after issuing and send it yourself, or add an email to the customer first.</p>
          )}
        </>
      )}
    </FormDialog>
  );
}

export function EmailAgainButton({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const { lang } = useWords();
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button onClick={open}>
          <Mail aria-hidden />
          {invoice.emailedTo ? "Email again" : "Email invoice"}
        </Button>
      )}
      title={`Email ${invoiceName(invoice, lang).toLowerCase()} to ${invoice.customer.email}?`}
      lines={[
        { tone: "main", result: "The PDF is emailed", detail: `To ${invoice.customer.email}, with the amount and due date in the message.` },
        { tone: "none", result: "The invoice does not change", detail: "Its number, lines and due date stay." },
      ]}
      confirmLabel="Send email"
      pendingLabel="Sending…"
      cancelLabel="Don't send"
      run={() => emailInvoice(invoice.id)}
    />
  );
}

/** BILL-07: what the customer paid. A second save corrects it. */
export function PaymentDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const { lang } = useWords();
  const corrected = invoice.paidCents !== null;
  return (
    <FormDialog
      trigger={<Button color={corrected ? undefined : "primary"}>{corrected ? "Correct payment" : "Record payment"}</Button>}
      title={corrected ? "Correct the payment" : "Record the payment"}
      description={`${invoiceName(invoice, lang)} is for ${dollars(invoice.amountCents)}.`}
      action={recordPayment.bind(null, invoice.id)}
      submitLabel="Save payment"
      size="sm"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Amount paid" name="paid" inputMode="decimal" defaultValue={v?.paid ?? ((invoice.paidCents ?? invoice.amountCents) / 100).toFixed(2)} required />
            <TextField label="Date paid" name="paidOn" type="date" defaultValue={v?.paidOn ?? invoice.paidOn ?? invoice.today} required />
          </div>
          <TextAreaField label="Note" name="note" defaultValue={v?.note ?? invoice.paymentNote} maxLength={500} rows={2} hint="For example, the check number, or why it is short." />
        </>
      )}
    </FormDialog>
  );
}

export function VoidDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const { lang } = useWords();
  return (
    <FormDialog
      trigger={<Button variant="ghost">Void</Button>}
      title={`Void ${invoiceName(invoice, lang).toLowerCase()}?`}
      description="The customer owes nothing on it. It keeps its number, and the PDF prints as void. This can't be undone."
      action={voidInvoice.bind(null, invoice.id)}
      submitLabel="Void invoice"
      submitColor="error"
      closeLabel="Keep it"
      size="sm"
    >
      {(v) => <TextField label="Reason" name="reason" defaultValue={v?.reason} maxLength={500} required hint="For example: billed the wrong customer." />}
    </FormDialog>
  );
}
