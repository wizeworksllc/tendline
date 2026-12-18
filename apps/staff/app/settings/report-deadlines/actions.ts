"use server";

import { REPORT_EXTRA_ALERT_DAYS } from "@tendline/contracts";
import { staffWords } from "@tendline/i18n";
import type { FormState } from "@/lib/form-state";
import { staffLang } from "@/lib/lang";
import { fieldRefused, submit } from "@/lib/submit";

/** RPT-03: the agency's own days before a report is due, typed as "45, 14". */
export async function updateReportAlerts(prev: FormState, form: FormData): Promise<FormState> {
  const typed = String(form.get("extra") ?? "").trim();
  const parts = typed ? typed.split(/[,\s]+/).filter(Boolean) : [];
  const [min, max] = REPORT_EXTRA_ALERT_DAYS.range;
  const days = parts.map(Number);
  if (parts.length > REPORT_EXTRA_ALERT_DAYS.max || days.some((d, i) => !/^\d{1,3}$/.test(parts[i]!) || d < min || d > max)) {
    return fieldRefused(prev, form, { extra: staffWords(await staffLang()).clinical.alerts.error });
  }
  return (await submit(prev, form, { path: "/settings/report-alerts", method: "PATCH", body: { extra: days }, refresh: "/settings/report-deadlines" })).state;
}
