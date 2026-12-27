import { cache } from "react";
import type { CustomerDetail, CustomerList, PrivateInvoiceDetail, PrivateInvoiceView, PrivatePayOverview, PrivateReminderPreview } from "@tendline/contracts";
import { PRIVATE_INVOICE_VIEWS } from "@tendline/contracts";
import { api } from "@/lib/api";

async function read<T>(path: string): Promise<T | null> {
  const res = await api(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

/** BILL-07: the invoices in a view, with balances and the customers to bill. The API audits the read. */
export async function getPrivatePay(view?: string): Promise<PrivatePayOverview> {
  const v = PRIVATE_INVOICE_VIEWS.includes(view as PrivateInvoiceView) ? `?view=${view}` : "";
  return (await read<PrivatePayOverview>(`/private-pay${v}`))!;
}

export const getInvoice = (id: string) => read<PrivateInvoiceDetail>(`/private-pay/invoices/${encodeURIComponent(id)}`);
/** D-109: the words of the reminder for an overdue invoice, to read before sending it. */
export const getReminder = async (id: string) => (await read<PrivateReminderPreview>(`/private-pay/invoices/${encodeURIComponent(id)}/reminder`))!;
export const getCustomers = async () => (await read<CustomerList>("/private-pay/customers"))!;
/** Asked once: the record's frame and its tab both read it. */
export const getCustomer = cache((id: string) => read<CustomerDetail>(`/private-pay/customers/${encodeURIComponent(id)}`));
