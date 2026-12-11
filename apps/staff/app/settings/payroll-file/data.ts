import type { PayrollFilePage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PAY-01 (Q-09): the payroll file's layout, its earning codes and who has no payroll ID. */
export async function getPayrollFile(): Promise<PayrollFilePage> {
  const res = await api("/settings/payroll-file");
  if (!res.ok) throw new Error(`GET /settings/payroll-file failed with ${res.status}`);
  return (await res.json()) as PayrollFilePage;
}
