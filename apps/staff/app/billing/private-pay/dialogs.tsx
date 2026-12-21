"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Checkbox, Fieldset, FieldsetLegend, MetadataItem, MetadataList } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, PRIVATE_PAY_USUAL_UNIT } from "@tendline/contracts";
import type {
  CustomerDetail,
  CustomerOption,
  CustomerRateOut,
  PlaceToBill,
  PrivateInvoiceDetail,
  PrivateInvoiceSummary,
  PrivatePaymentOut,
  PrivateReminderPreview,
  UnbilledWork,
} from "@tendline/contracts";
import { Mail, Pencil, Plus, Send, Trash2 } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { MoreMenu } from "@tendline/ui/more-menu";
import { ChoiceField, FormDialog, picked, TextAreaField, DateTextField, TextField } from "@/components/form-dialog";
import { dollars } from "@/lib/format";
import { invoiceName, NOT_LISTED, rateText } from "@/lib/private-pay";
import { useWords } from "@/components/lang";
import {
  addLine,
  addSessions,
  addRate,
  billSessions,
  createCustomer,
  createInvoice,
  deleteInvoice,
  emailInvoice,
  issueInvoice,
  removeLine,
  removePayment,
  removeRate,
  savePayment,
  sendReminder,
  setCustomerActive,
  updateCustomer,
  updateMemo,
  voidInvoice,
} from "./actions";

/** BILL-07: start a draft for a customer. */
export function NewInvoiceDialog({ customers, customerId }: { customers: CustomerOption[]; customerId?: string }) {
  const w = useWords().t.office.ppDialog;
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          {w.newInvoice}
        </Button>
      }
      title={w.newInvoice}
      description={w.newInvoiceText}
      action={createInvoice}
      submitLabel={w.startDraft}
      size="sm"
    >
      {(v) => (
        <>
          <ChoiceField label={w.customer} name="customerId" options={Object.fromEntries(customers.map((c) => [c.id, c.name]))} defaultValue={v?.customerId ?? customerId ?? customers[0]!.id} />
          <TextField label={w.for} name="memo" defaultValue={v?.memo} maxLength={200} hint={w.forHint} />
        </>
      )}
    </FormDialog>
  );
}

/** A form a link can open: "?open=rate" on the page. Closing it takes the word out of the address. */
function useOpenLink(form: "rate" | "edit") {
  const asked = useSearchParams().get("open") === form;
  const [own, setOwn] = useState(false);
  const setOpen = (open: boolean) => {
    setOwn(open);
    if (!open && asked) window.history.replaceState(null, "", window.location.pathname);
  };
  return [asked || own, setOpen] as const;
}

type Sent = Record<string, string> | null;

function AddressFields({ v, customer }: { v: Sent; customer?: CustomerDetail }) {
  const w = useWords().t.office.ppDialog;
  return (
    <>
      <TextField label={w.street} name="addressLine" defaultValue={v?.addressLine ?? customer?.addressLine} maxLength={200} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,2fr)]">
        <TextField label={w.city} name="city" defaultValue={v?.city ?? customer?.city} maxLength={100} />
        <TextField label={w.state} name="state" defaultValue={v?.state ?? customer?.state ?? "CA"} maxLength={2} />
        <TextField label={w.zip} name="zip" inputMode="numeric" defaultValue={v?.zip ?? customer?.zip} maxLength={10} />
      </div>
    </>
  );
}

/** BILL-07: change a customer's details. "?open=edit" opens it (Finish setup's "Add email"). */
export function CustomerDialog({ customer }: { customer: CustomerDetail }) {
  const w = useWords().t.office.ppDialog;
  const [open, setOpen] = useOpenLink("edit");
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" className="max-sm:min-h-11" aria-label={w.editDetails}>
          {w.edit}
        </Button>
      }
      title={w.editTitle(customer.name)}
      action={updateCustomer.bind(null, customer.id)}
      submitLabel={w.saveDetails}
      size="lg"
    >
      {(v) => (
        <>
          <TextField label={w.name} name="name" defaultValue={v?.name ?? customer.name} maxLength={200} required />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.contact} name="contactName" defaultValue={v?.contactName ?? customer.contactName} maxLength={200} hint={w.contactHint} />
            <TextField label={w.email} name="email" type="email" defaultValue={v?.email ?? customer.email} maxLength={254} hint={w.emailHint} />
            <TextField label={w.phone} name="phone" type="tel" defaultValue={v?.phone ?? customer.phone} maxLength={20} />
            <TextField label={w.days} name="termsDays" inputMode="numeric" defaultValue={v?.termsDays ?? String(customer.termsDays)} required hint={w.daysHint} />
          </div>
          <AddressFields v={v} customer={customer} />
        </>
      )}
    </FormDialog>
  );
}

/**
 * BILL-07 (D-110): a new customer in one step: the place it pays for, who gets
 * the invoices and its first rates. A place brings its name, phone and address.
 * label: the button's words where adding a customer is not the page's main action (Community partners).
 */
export function AddCustomerDialog({ places, label }: { places: PlaceToBill[]; label?: string }) {
  const w = useWords().t.office.ppDialog;
  return (
    <FormDialog
      trigger={
        <Button color={label ? undefined : "primary"}>
          <Plus aria-hidden />
          {label ?? w.addCustomer}
        </Button>
      }
      title={w.addCustomer}
      description={w.addText}
      action={createCustomer}
      submitLabel={w.addCustomer}
      size="lg"
    >
      {(v) => <NewCustomerFields v={v} places={places} />}
    </FormDialog>
  );
}

function NewCustomerFields({ v, places }: { v: Sent; places: PlaceToBill[] }) {
  const { t, terms } = useWords();
  const w = t.office.ppDialog;
  const [place, setPlace] = useState(places.length ? "" : NOT_LISTED);
  const typed = place === NOT_LISTED;
  const options = Object.fromEntries([["", w.choosePlace], ...places.map((p) => [p.id, `${p.name}, ${p.city}`]), [NOT_LISTED, w.notListed]]);
  const days = <TextField label={w.days} name="termsDays" inputMode="numeric" defaultValue={v?.termsDays ?? "30"} required hint={typed ? w.daysHint : undefined} />;
  return (
    <>
      {places.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
          <ChoiceField label={w.place} name="place" options={options} defaultValue={v?.place ?? ""} hint={typed ? undefined : w.placeHint} onChange={setPlace} />
          {days}
        </div>
      ) : (
        <input type="hidden" name="place" value={NOT_LISTED} />
      )}
      {typed && <TextField label={w.name} name="name" defaultValue={v?.name} maxLength={200} required />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={w.contact} name="contactName" defaultValue={v?.contactName} maxLength={200} hint={w.contactHint} />
        <TextField label={w.email} name="email" type="email" defaultValue={v?.email} maxLength={254} hint={w.emailHint} />
        {typed && <TextField label={w.phone} name="phone" type="tel" defaultValue={v?.phone} maxLength={20} />}
        {places.length === 0 && days}
      </div>
      {typed && <AddressFields v={v} />}
      <Fieldset className="border-t border-base-200">
        <FieldsetLegend>{w.firstRates}</FieldsetLegend>
        <p className="text-sm text-secondary">{w.firstRatesText}</p>
        <div className="mt-3 flex flex-col gap-4">
          {PRIVATE_PAY_SERVICES.map((s) => (
            <div key={s} role="group" aria-label={terms.service[s]} className="grid grid-cols-2 gap-4">
              <TextField label={w.rateOf(terms.service[s])} name={`rate-${s}`} inputMode="decimal" defaultValue={v?.[`rate-${s}`]} />
              <ChoiceField label={w.billedBy} name={`unit-${s}`} options={{ hour: w.byHour, session: w.bySession }} defaultValue={v?.[`unit-${s}`] ?? PRIVATE_PAY_USUAL_UNIT[s]} />
            </div>
          ))}
        </div>
      </Fieldset>
    </>
  );
}

/** Stop or start billing a customer, from the header's More menu (a rare change). Their invoices stay. */
export function CustomerMore({ customer }: { customer: CustomerDetail }) {
  const { t } = useWords();
  const w = t.office.ppDialog;
  const [open, setOpen] = useState(false);
  return (
    <>
      <MoreMenu label={t.common.more} items={[{ label: customer.active ? w.makeInactive : w.makeActive, onSelect: () => setOpen(true) }]} />
      <ActiveDialog customer={customer} open={open} onOpenChange={setOpen} />
    </>
  );
}

function ActiveDialog({ customer, open, onOpenChange }: { customer: CustomerDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const w = useWords().t.office.ppDialog;
  if (!customer.active) {
    return (
      <ConfirmButton
        open={open}
        onOpenChange={onOpenChange}
        title={w.makeActiveTitle(customer.name)}
        lines={[{ tone: "main", result: w.billedAgain, detail: w.billedAgainText }]}
        confirmLabel={w.makeActive}
        pendingLabel={w.saving}
        cancelLabel={w.keepInactive}
        run={() => setCustomerActive(customer.id, true)}
      />
    );
  }
  return (
    <ConfirmButton
      open={open}
      onOpenChange={onOpenChange}
      title={w.makeInactiveTitle(customer.name)}
      lines={[
        { tone: "main", result: w.noNew, detail: w.noNewText },
        { tone: "none", result: w.stay, detail: w.stayText },
      ]}
      confirmLabel={w.makeInactive}
      pendingLabel={w.saving}
      cancelLabel={w.keepActive}
      run={() => setCustomerActive(customer.id, false)}
    />
  );
}

/** BILL-07: a rate for a service. The first one can start any day; a change starts after today. "?open=rate" opens it. */
export function RateDialog({ customerId, today, hasRates }: { customerId: string; today: string; hasRates: boolean }) {
  const { t, terms } = useWords();
  const w = t.office.ppDialog;
  const [open, setOpen] = useOpenLink("rate");
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" className="max-sm:min-h-11">
          <Plus aria-hidden />
          {w.addRate}
        </Button>
      }
      title={w.addRate}
      description={hasRates ? w.rateChange : w.rateFirst}
      action={addRate.bind(null, customerId)}
      submitLabel={w.saveRate}
      size="sm"
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={w.service} name="service" options={{ consulting: terms.service.consulting, training: terms.service.training }} defaultValue={v?.service ?? "consulting"} />
            <ChoiceField label={w.billedBy} name="unit" options={{ hour: w.byHour, session: w.bySession }} defaultValue={v?.unit ?? "hour"} />
            <TextField label={w.rate} name="rate" inputMode="decimal" defaultValue={v?.rate} required hint={w.rateHint} />
            <DateTextField mode="pick" label={w.starts} name="effectiveFrom" defaultValue={v?.effectiveFrom ?? today} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

export function RemoveRateButton({ customerId, rate }: { customerId: string; rate: CustomerRateOut }) {
  const { lang, t, terms, f } = useWords();
  const w = t.office.ppDialog;
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button size="sm" className="max-sm:min-h-11" onClick={open}>
          {w.remove}
        </Button>
      )}
      title={w.removeRateTitle(terms.service[rate.service].toLowerCase(), f.date(rate.effectiveFrom))}
      lines={[
        { tone: "main", result: w.rateRemoved, detail: w.rateWontStart(rateText(rate.rateCents, rate.unit, lang)) },
        { tone: "none", result: w.nothingElse, detail: w.notStarted },
      ]}
      confirmLabel={w.removeRate}
      pendingLabel={w.removing}
      cancelLabel={w.keepIt}
      run={() => removeRate(customerId, rate.id)}
    />
  );
}

export function MemoDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const { t } = useWords();
  const w = t.office.ppDialog;
  return (
    <FormDialog
      trigger={
        <Button size="sm" className="max-sm:min-h-11">
          <Pencil aria-hidden />
          {invoice.memo ? w.edit : w.addFor}
        </Button>
      }
      title={w.memoTitle}
      action={updateMemo.bind(null, invoice.id)}
      submitLabel={t.common.save}
      size="sm"
    >
      {(v) => <TextField label={w.for} name="memo" defaultValue={v?.memo ?? invoice.memo} maxLength={200} hint={w.memoHint} />}
    </FormDialog>
  );
}

/** BILL-07: a line of work on a draft, at the customer's rate on its date. */
export function LineDialog({ invoice, primary }: { invoice: PrivateInvoiceDetail; primary: boolean }) {
  const { t, terms } = useWords();
  const w = t.office.ppDialog;
  const services = [...new Set(invoice.rates.map((r) => r.service))];
  return (
    <FormDialog
      trigger={
        <Button color={primary ? "primary" : undefined}>
          <Plus aria-hidden />
          {w.addLine}
        </Button>
      }
      title={w.addLineTitle}
      description={w.pricedAt(invoice.customer.name)}
      action={addLine.bind(null, invoice.id)}
      submitLabel={w.addLine}
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateTextField mode="type" label={w.workDate} name="day" defaultValue={v?.day ?? invoice.today} required />
            <ChoiceField label={w.service} name="service" options={Object.fromEntries(services.map((s) => [s, terms.service[s]]))} defaultValue={v?.service ?? services[0]!} />
          </div>
          <TextField label={w.description} name="description" defaultValue={v?.description} maxLength={300} required hint={w.descriptionHint} />
          <TextField label={w.quantity} name="quantity" inputMode="decimal" defaultValue={v?.quantity} required hint={w.quantityHint} />
        </>
      )}
    </FormDialog>
  );
}

/** VISIT-10: bill done facility sessions, one line each, by the hours from check-in to check-out. */
export function SessionsDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const { t, terms, f } = useWords();
  const w = t.office.ppDialog;
  const n = invoice.sessions.length;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.addSessions(n)}</Button>}
      title={w.sessionsTitle}
      description={w.sessionsText(invoice.customer.name)}
      action={addSessions.bind(null, invoice.id)}
      submitLabel={w.addToInvoice}
      size="lg"
    >
      {(v) => {
        const sent = v ? picked(v.ids) : null;
        return (
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">{w.sessionsLegend}</legend>
            {invoice.sessions.map((s) => (
              <Checkbox key={s.id} name="ids" value={s.id} defaultChecked={sent ? sent.includes(s.id) : true} color="primary" className="items-start">
                <span className="flex flex-col">
                  <span className="font-semibold">{f.date(s.day)} · {s.facility}</span>
                  <span className="text-secondary">
                    {terms.service[s.service]}{s.topic ? `: ${s.topic}` : ""} · {s.staff} · {f.duration(s.minutes)}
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
  const w = useWords().t.office.ppDialog;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-end gap-1">
      <Button size="sm" className="max-sm:min-h-11" aria-label={w.removeLabel(label)} disabled={pending} onClick={() => start(async () => setError(await removeLine(invoiceId, lineId)))}>
        <Trash2 aria-hidden />
        <span className="max-sm:sr-only">{pending ? w.removing : w.remove}</span>
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

/**
 * The invoice header's rare and dangerous actions, behind More: "Delete draft"
 * for a draft; once issued, the PDF and the invoice's email when their own
 * buttons do not show, and "Void". Each keeps its confirm dialog.
 */
export function InvoiceMore({ invoice, email, pdf }: { invoice: PrivateInvoiceDetail; email: boolean; pdf?: string }) {
  const { t } = useWords();
  const w = t.office.ppDialog;
  const [open, setOpen] = useState<"delete" | "void" | "email" | null>(null);
  const items = [
    ...(pdf ? [{ label: "PDF", onSelect: () => void window.open(pdf, "_blank", "noopener") }] : []),
    ...(email ? [{ label: invoice.emailedTo ? w.emailAgain : w.emailInvoice, onSelect: () => setOpen("email") }] : []),
    ...(invoice.status === "draft" ? [{ label: w.deleteDraft, onSelect: () => setOpen("delete") }] : []),
    ...(invoice.status === "issued" ? [{ label: w.void, onSelect: () => setOpen("void") }] : []),
  ];
  if (!items.length) return null;
  const change = (next: boolean) => !next && setOpen(null);
  return (
    <>
      <MoreMenu label={t.common.more} items={items} />
      {email && <EmailDialog invoice={invoice} open={open === "email"} onOpenChange={change} />}
      {invoice.status === "draft" && <DeleteDraftDialog invoice={invoice} open={open === "delete"} onOpenChange={change} />}
      {invoice.status === "issued" && <VoidDialog invoice={invoice} open={open === "void"} onOpenChange={change} />}
    </>
  );
}

function DeleteDraftDialog({ invoice, open, onOpenChange }: { invoice: PrivateInvoiceDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const w = useWords().t.office.ppDialog;
  return (
    <ConfirmButton
      open={open}
      onOpenChange={onOpenChange}
      title={w.deleteDraftTitle(invoice.customer.name)}
      lines={[
        { tone: "main", result: w.draftRemoved, detail: w.draftRemovedText },
        { tone: "none", result: w.nothingElse, detail: w.customerStays },
      ]}
      confirmLabel={w.deleteDraft}
      pendingLabel={w.deleting}
      cancelLabel={w.keepIt}
      run={() => deleteInvoice(invoice.id)}
    />
  );
}

/** BILL-07: issue the draft. Its lines lock and it takes the next number. */
export function IssueDialog({ invoice }: { invoice: PrivateInvoiceDetail }) {
  const w = useWords().t.office.ppDialog;
  const email = invoice.customer.email;
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Send aria-hidden />
          {w.issue}
        </Button>
      }
      title={w.issueTitle(dollars(invoice.amountCents), invoice.customer.name)}
      description={w.issueText(invoice.customer.termsDays)}
      action={issueInvoice.bind(null, invoice.id)}
      submitLabel={w.issue}
      size="sm"
    >
      {(v) => (
        <>
          <DateTextField mode="type" label={w.invoiceDate} name="issuedOn" defaultValue={v?.issuedOn ?? invoice.today} required />
          {email ? (
            <Checkbox name="email" defaultChecked={v ? v.email === "on" : true} color="primary">
              {w.emailPdf(email)}
            </Checkbox>
          ) : (
            <p className="text-sm text-secondary">{w.noEmail(invoice.customer.name)}</p>
          )}
        </>
      )}
    </FormDialog>
  );
}

/** Email the invoice: a button while it has not gone out, else opened from More. */
export function EmailDialog({ invoice, open, onOpenChange }: { invoice: PrivateInvoiceDetail; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { lang, t } = useWords();
  const w = t.office.ppDialog;
  return (
    <ConfirmButton
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        onOpenChange
          ? undefined
          : (show) => (
              <Button onClick={show}>
                <Mail aria-hidden />
                {w.emailInvoice}
              </Button>
            )
      }
      title={w.emailTitle(invoiceName(invoice, lang).toLowerCase(), invoice.customer.email!)}
      lines={[
        { tone: "main", result: w.pdfEmailed, detail: w.pdfEmailedText(invoice.customer.email!) },
        { tone: "none", result: w.noChange, detail: w.noChangeText },
      ]}
      confirmLabel={w.sendEmail}
      pendingLabel={w.sending}
      cancelLabel={w.dontSend}
      run={() => emailInvoice(invoice.id)}
    />
  );
}

/** BILL-07 (D-109): the reminder as it will read, then Send. startOpen: the reader came from "Send reminder" in To do. */
export function ReminderDialog({ invoice, preview, startOpen }: { invoice: PrivateInvoiceDetail; preview: PrivateReminderPreview; startOpen: boolean }) {
  const { lang, t, f } = useWords();
  const w = t.office.ppDialog;
  const [open, setOpen] = useState(startOpen);
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button>
          {/* No icon on a phone, so the three actions share one row in Spanish too. */}
          <Mail aria-hidden className="max-sm:hidden" />
          {w.remind}
        </Button>
      }
      title={w.remindTitle(invoiceName(invoice, lang).toLowerCase())}
      description={`${w.remindText}${invoice.remindedOn ? ` ${w.remindedLast(f.date(invoice.remindedOn))}` : ""}`}
      action={sendReminder.bind(null, invoice.id)}
      submitLabel={w.remind}
      closeLabel={w.notYet}
      size="md"
    >
      {() => (
        <MetadataList layout="stack">
          <MetadataItem label={w.to}>{preview.to}</MetadataItem>
          <MetadataItem label={w.subject}>{preview.subject}</MetadataItem>
          <MetadataItem label={w.message}>
            <span className="flex flex-col gap-2">
              {preview.text.map((p) => (
                <span key={p}>{p}</span>
              ))}
            </span>
          </MetadataItem>
        </MetadataList>
      )}
    </FormDialog>
  );
}

/**
 * BILL-07 (D-109): one payment. It starts at what is still owed; a payment
 * given corrects that one. onList: opened from a row of the list, which stays.
 */
export function PaymentDialog({
  invoice,
  today,
  payment,
  onList = false,
  ...control
}: {
  invoice: PrivateInvoiceSummary;
  today: string;
  payment?: PrivatePaymentOut;
  onList?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { lang, t } = useWords();
  const w = t.office.ppDialog;
  const pay = t.office.billing.payment;
  const name = invoiceName(invoice, lang);
  return (
    <FormDialog
      {...control}
      trigger={
        control.onOpenChange ? undefined : (
          <Button size={onList ? "sm" : undefined} color={onList ? undefined : "primary"} className={onList ? "row-link-over whitespace-nowrap" : undefined}>
            {pay.record}
          </Button>
        )
      }
      title={payment ? pay.correctTitle : pay.recordTitle}
      description={
        invoice.paidCents !== null && !payment
          ? w.paidSoFar(name, dollars(invoice.amountCents), dollars(invoice.paidCents), dollars(invoice.owedCents))
          : w.paymentText(name, dollars(invoice.amountCents))
      }
      action={savePayment.bind(null, invoice.id, payment?.id ?? null, onList)}
      submitLabel={pay.save}
      size="sm"
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={pay.amount} name="paid" inputMode="decimal" defaultValue={v?.paid ?? ((payment?.amountCents ?? invoice.owedCents) / 100).toFixed(2)} required />
            <DateTextField mode="type" label={pay.date} name="paidOn" defaultValue={v?.paidOn ?? payment?.paidOn ?? today} required />
          </div>
          <TextAreaField label={pay.note} name="note" defaultValue={v?.note ?? payment?.note} maxLength={500} rows={2} hint={w.paymentHint} />
        </>
      )}
    </FormDialog>
  );
}

/** Correct or remove one payment, from its row. */
export function PaymentMore({ invoice, payment }: { invoice: PrivateInvoiceDetail; payment: PrivatePaymentOut }) {
  const { t, f } = useWords();
  const w = t.office.ppDialog;
  const [open, setOpen] = useState<"correct" | "remove" | null>(null);
  const change = (next: boolean) => !next && setOpen(null);
  const amount = dollars(payment.amountCents);
  const left = Math.max(0, invoice.amountCents - (invoice.paidCents! - payment.amountCents));
  return (
    <>
      <MoreMenu
        label={t.office.invoice.paymentMore(amount, f.dateShort(payment.paidOn))}
        items={[
          { label: w.correct, onSelect: () => setOpen("correct") },
          { label: w.remove, onSelect: () => setOpen("remove"), danger: true },
        ]}
      />
      <PaymentDialog invoice={invoice} today={invoice.today} payment={payment} open={open === "correct"} onOpenChange={change} />
      <ConfirmButton
        open={open === "remove"}
        onOpenChange={change}
        title={w.removePaymentTitle(amount, f.date(payment.paidOn))}
        lines={[
          { tone: "main", result: w.paymentGone, detail: w.paymentGoneText(dollars(left)) },
          { tone: "none", result: w.invoiceStays, detail: w.invoiceStaysText },
        ]}
        confirmLabel={w.removePayment}
        pendingLabel={w.removing}
        cancelLabel={w.keepIt}
        run={() => removePayment(invoice.id, payment.id)}
      />
    </>
  );
}

/** VISIT-10 (D-109): puts a customer's finished sessions on their draft, or on a new one, and opens it. */
export function BillSessionsButton({ work }: { work: UnbilledWork }) {
  const w = useWords().t.office.privatePay.unbilled;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const act = work.draftId ? w.add : w.start;
  return (
    <span className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        className="max-sm:min-h-11 whitespace-nowrap"
        aria-label={w.forCustomer(act, work.customer.name)}
        disabled={pending}
        onClick={() => start(async () => setError(await billSessions(work.customer.id, work.draftId, work.sessionIds)))}
      >
        {pending ? w.working : act}
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

function VoidDialog({ invoice, open, onOpenChange }: { invoice: PrivateInvoiceDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { lang, t } = useWords();
  const w = t.office.ppDialog;
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={w.voidTitle(invoiceName(invoice, lang).toLowerCase())}
      description={w.voidText}
      action={voidInvoice.bind(null, invoice.id)}
      submitLabel={w.voidInvoice}
      submitColor="error"
      closeLabel={w.keepIt}
      size="sm"
    >
      {(v) => <TextField label={w.reason} name="reason" defaultValue={v?.reason} maxLength={500} required hint={w.reasonHint} />}
    </FormDialog>
  );
}
