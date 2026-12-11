"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** PAY-01 (Q-09): the payroll file's layout and the earning codes for mileage and expenses. */
export async function updatePayrollFile(prev: FormState, form: FormData): Promise<FormState> {
  const body = {
    payrollLayout: String(form.get("payrollLayout") ?? ""),
    payrollMileageCode: String(form.get("payrollMileageCode") ?? "").trim(),
    payrollExpenseCode: String(form.get("payrollExpenseCode") ?? "").trim(),
  };
  return (await submit(prev, form, { path: "/settings/rules", method: "PATCH", body, refresh: "/settings/payroll-file" })).state;
}
