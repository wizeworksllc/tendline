import type { BillingHome, BillingOverview, Worksheet } from "@tendline/contracts";
import { api } from "@/lib/api";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const query = (month?: string) => (month && MONTH.test(month) ? `?month=${month}` : "");

/** BILL-01, BILL-03: every center's month. The API audits the read. */
export async function getBilling(month?: string): Promise<BillingOverview> {
  const res = await api(`/billing${query(month)}`);
  if (res.status === 400) return getBilling();
  if (!res.ok) throw new Error(`GET /billing failed with ${res.status}`);
  return (await res.json()) as BillingOverview;
}

/** BILL-01, BILL-02: one center's worksheet. Null when there is no such center. */
export async function getWorksheet(centerId: string, month?: string): Promise<Worksheet | null> {
  const res = await api(`/billing/${encodeURIComponent(centerId)}${query(month)}`);
  if (res.status === 404) return null;
  if (res.status === 400 && month) return getWorksheet(centerId);
  if (!res.ok) throw new Error(`GET /billing/:id failed with ${res.status}`);
  return (await res.json()) as Worksheet;
}

/** BILL-05, BILL-06 (D-107): the Billing home, every center for the months up to `to`. The API audits the read. */
export async function getBillingHome(to?: string): Promise<BillingHome> {
  const res = await api(`/billing/home${to && MONTH.test(to) ? `?to=${to}` : ""}`);
  if (!res.ok) throw new Error(`GET /billing/home failed with ${res.status}`);
  return (await res.json()) as BillingHome;
}
