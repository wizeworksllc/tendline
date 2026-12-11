import type { PayPeriodDetail, PayrollOverview } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PAY-01: every pay period, newest first. The API audits the read. */
export async function getPayroll(): Promise<PayrollOverview> {
  const res = await api("/payroll");
  if (!res.ok) throw new Error(`GET /payroll failed with ${res.status}`);
  return (await res.json()) as PayrollOverview;
}

/** PAY-01: one period and its lines. Null when there is no such period. */
export async function getPayPeriod(id: string): Promise<PayPeriodDetail | null> {
  const res = await api(`/payroll/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`GET /payroll/:id failed with ${res.status}`);
  return (await res.json()) as PayPeriodDetail;
}
