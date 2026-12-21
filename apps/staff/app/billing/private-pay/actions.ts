"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PRIVATE_PAY_SERVICES, type ApiError, type CustomerInput, type CustomerRateInput, type NewCustomerInput, type PrivateInvoiceDetail, type PrivateInvoiceLineInput, type PrivatePaymentInput, type PrivatePayService, type PrivatePayUnit } from "@tendline/contracts";
import { api } from "@/lib/api";
import { centsFrom } from "@/lib/format";
import type { FormState } from "@/lib/form-state";
import { getWords } from "@/lib/lang";
import { BASE, NOT_LISTED } from "@/lib/private-pay";
import { fieldRefused, refused, submit } from "@/lib/submit";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const orNull = (form: FormData, key: string) => text(form, key) || null;
const inv = (id: string) => `/private-pay/invoices/${encodeURIComponent(id)}`;
const cust = (id: string) => `/private-pay/customers/${encodeURIComponent(id)}`;
const words = async () => (await getWords()).t.office.privatePay;

/** Why the API refused, or null once done. Anything else unexpected throws to the error page. */
async function send(path: string, method: string, body?: unknown): Promise<string | null> {
  const res = await api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
  revalidatePath(BASE, "layout");
  return null;
}

async function customerFrom(form: FormData): Promise<CustomerInput | string> {
  const terms = text(form, "termsDays");
  const termsDays = Number(terms);
  if (!/^\d{1,3}$/.test(terms) || termsDays > 120) return (await words()).badDays;
  return {
    name: text(form, "name"),
    contactName: orNull(form, "contactName"),
    email: orNull(form, "email"),
    phone: orNull(form, "phone"),
    addressLine: orNull(form, "addressLine"),
    city: orNull(form, "city"),
    state: orNull(form, "state"),
    zip: orNull(form, "zip"),
    termsDays,
  };
}

/** BILL-07 (D-110): a new customer with the place it pays for and its first rates, then its page. */
export async function createCustomer(prev: FormState, form: FormData): Promise<FormState> {
  const { t } = await getWords();
  const place = text(form, "place");
  if (!place) return refused(prev, form, t.office.ppDialog.placeNeeded);
  const details = await customerFrom(form);
  if (typeof details === "string") return fieldRefused(prev, form, { termsDays: details });
  const rates: NewCustomerInput["rates"] = [];
  for (const service of PRIVATE_PAY_SERVICES) {
    const typed = text(form, `rate-${service}`);
    if (!typed) continue;
    const rateCents = centsFrom(typed);
    if (rateCents === null) return fieldRefused(prev, form, { [`rate-${service}`]: t.office.privatePay.badRate });
    rates.push({ service, unit: text(form, `unit-${service}`) as PrivatePayUnit, rateCents });
  }
  // A place from the list brings its own name, phone and address, so the form does not ask for them.
  const { contactName, email, termsDays } = details;
  const body: NewCustomerInput = place === NOT_LISTED ? { ...details, rates } : { facilityId: place, contactName, email, termsDays, rates };
  const { state, res } = await submit(prev, form, { path: "/private-pay/customers", method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/customers/${((await res.json()) as { id: string }).id}`);
}

export async function updateCustomer(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = await customerFrom(form);
  if (typeof body === "string") return refused(prev, form, body);
  return (await submit(prev, form, { path: cust(id), method: "PATCH", body, refresh: BASE })).state;
}

export async function setCustomerActive(id: string, active: boolean): Promise<string | null> {
  return send(cust(id), "PATCH", { active });
}

export async function addRate(customerId: string, prev: FormState, form: FormData): Promise<FormState> {
  const rateCents = centsFrom(text(form, "rate"));
  if (rateCents === null) return refused(prev, form, (await words()).badRate);
  const body: CustomerRateInput = {
    service: text(form, "service") as PrivatePayService,
    unit: text(form, "unit") as PrivatePayUnit,
    rateCents,
    effectiveFrom: text(form, "effectiveFrom"),
  };
  return (await submit(prev, form, { path: `${cust(customerId)}/rates`, method: "POST", body, refresh: BASE })).state;
}

export async function removeRate(customerId: string, rateId: string): Promise<string | null> {
  return send(`${cust(customerId)}/rates/${encodeURIComponent(rateId)}`, "DELETE");
}

/** BILL-07: a new draft for a customer, then the draft to add its lines. */
export async function createInvoice(prev: FormState, form: FormData): Promise<FormState> {
  const body = { customerId: text(form, "customerId"), memo: orNull(form, "memo") };
  const { state, res } = await submit(prev, form, { path: "/private-pay/invoices", method: "POST", body, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${((await res.json()) as PrivateInvoiceDetail).id}`);
}

/** VISIT-10 (D-109): a customer's finished sessions on their draft, or on a new one, then that draft to check and issue. */
export async function billSessions(customerId: string, draftId: string | null, ids: string[]): Promise<string | null> {
  const res = await api(draftId ? `${inv(draftId)}/sessions` : "/private-pay/invoices", {
    method: "POST",
    body: JSON.stringify(draftId ? { ids } : { customerId, memo: null, sessionIds: ids }),
  });
  if (res.status === 400) return ((await res.json()) as ApiError).error.message;
  if (!res.ok) throw new Error(`Billing sessions failed with ${res.status}`);
  revalidatePath(BASE, "layout");
  redirect(`${BASE}/${((await res.json()) as PrivateInvoiceDetail).id}`);
}

export async function updateMemo(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: inv(id), method: "PATCH", body: { memo: orNull(form, "memo") }, refresh: BASE })).state;
}

export async function addLine(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const typed = text(form, "quantity");
  const quantity = Number(typed);
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(typed) || quantity <= 0) return refused(prev, form, (await words()).badQuantity);
  const body: PrivateInvoiceLineInput = { day: text(form, "day"), service: text(form, "service") as PrivatePayService, description: text(form, "description"), quantity };
  return (await submit(prev, form, { path: `${inv(id)}/lines`, method: "POST", body, refresh: BASE })).state;
}

/** VISIT-10: one line for each done facility session ticked, by its hours at the customer's rate. */
export async function addSessions(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const ids = form.getAll("ids").map(String);
  if (ids.length === 0) return refused(prev, form, (await words()).noSessions);
  return (await submit(prev, form, { path: `${inv(id)}/sessions`, method: "POST", body: { ids }, refresh: BASE })).state;
}

export async function removeLine(id: string, lineId: string): Promise<string | null> {
  return send(`${inv(id)}/lines/${encodeURIComponent(lineId)}`, "DELETE");
}

export async function deleteInvoice(id: string): Promise<string | null> {
  const refusedWhy = await send(inv(id), "DELETE");
  if (refusedWhy) return refusedWhy;
  redirect(BASE);
}

/** BILL-07: number it, lock it and, when asked, email it. A failed email still leaves it issued. */
export async function issueInvoice(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const email = form.get("email") === "on";
  const { state, res } = await submit(prev, form, { path: `${inv(id)}/issue`, method: "POST", body: { issuedOn: text(form, "issuedOn"), email }, refresh: BASE });
  if (state.error || state.warning) return state;
  const { emailError } = (await res.json()) as { emailError: string | null };
  redirect(`${BASE}/${id}?${emailError ? "email=failed" : email ? "issued=emailed" : "issued=1"}`);
}

export async function emailInvoice(id: string): Promise<string | null> {
  const refusedWhy = await send(`${inv(id)}/email`, "POST");
  if (refusedWhy) return refusedWhy;
  redirect(`${BASE}/${id}?emailed=1`);
}

/** D-109: a reminder that an invoice is late, word for word as the dialog showed it. */
export async function sendReminder(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const { state } = await submit(prev, form, { path: `${inv(id)}/reminder`, method: "POST", refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${id}?reminded=1`);
}

/** BILL-07 (D-109): one payment that arrived, or a correction to one. On the list the reader stays there. */
export async function savePayment(id: string, paymentId: string | null, onList: boolean, prev: FormState, form: FormData): Promise<FormState> {
  const amountCents = centsFrom(text(form, "paid"));
  if (amountCents === null) return refused(prev, form, (await words()).badPaid);
  const body: PrivatePaymentInput = { amountCents, paidOn: text(form, "paidOn"), note: orNull(form, "note") };
  const path = `${inv(id)}/payments${paymentId ? `/${encodeURIComponent(paymentId)}` : ""}`;
  const { state } = await submit(prev, form, { path, method: paymentId ? "PATCH" : "POST", body, refresh: BASE });
  if (state.error || state.warning || onList) return state;
  // A clean address, so a message from issuing does not stay on screen.
  redirect(`${BASE}/${id}`);
}

export async function removePayment(id: string, paymentId: string): Promise<string | null> {
  return send(`${inv(id)}/payments/${encodeURIComponent(paymentId)}`, "DELETE");
}

export async function voidInvoice(id: string, prev: FormState, form: FormData): Promise<FormState> {
  const { state } = await submit(prev, form, { path: `${inv(id)}/void`, method: "POST", body: { reason: text(form, "reason") }, refresh: BASE });
  if (state.error || state.warning) return state;
  redirect(`${BASE}/${id}`);
}
