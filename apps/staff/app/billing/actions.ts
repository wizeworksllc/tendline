"use server";

import type { InvoiceEnterInput, PaymentInput } from "@tendline/contracts";
import { centsFrom } from "@/lib/format";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { refused, submit } from "@/lib/submit";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const path = (centerId: string, month: string, what: string) => `/billing/${encodeURIComponent(centerId)}/${month}/${what}`;

/** BILL-05: the worksheet is entered in eBilling. Its visits lock. */
export async function markEntered(centerId: string, month: string, prev: FormState, form: FormData): Promise<FormState> {
  const body: InvoiceEnterInput = { enteredOn: text(form, "enteredOn") };
  return (await submit(prev, form, { path: path(centerId, month, "enter"), method: "POST", body, refresh: "/billing" })).state;
}

/** BILL-06: what the Regional Center paid, and when. */
export async function recordPayment(centerId: string, month: string, prev: FormState, form: FormData): Promise<FormState> {
  const paidCents = centsFrom(text(form, "paid"));
  if (paidCents === null) return refused(prev, form, (await getWords()).t.office.billing.payment.badAmount);
  const body: PaymentInput = { paidCents, paidOn: text(form, "paidOn"), note: text(form, "note") || null };
  return (await submit(prev, form, { path: path(centerId, month, "payment"), method: "POST", body, refresh: "/billing" })).state;
}
