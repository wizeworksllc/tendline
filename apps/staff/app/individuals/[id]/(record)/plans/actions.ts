"use server";

import { REPORT_EVERY_MONTHS_MAX } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** "" is once; otherwise 1 to 12 months. */
const everyOf = (form: FormData) => {
  const n = Number(form.get("everyMonths") ?? "");
  return Number.isInteger(n) && n >= 1 && n <= REPORT_EVERY_MONTHS_MAX ? n : null;
};

const refresh = (clientId: string) => `/individuals/${clientId}/plans`;

/** RPT-01: a new schedule for one kind of report. */
export async function addReportDeadline(clientId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { templateId: form.get("templateId"), writerId: form.get("writerId"), firstDue: form.get("firstDue"), everyMonths: everyOf(form) };
  return (await submit(prev, form, { path: `/clients/${encodeURIComponent(clientId)}/report-deadlines`, method: "POST", body, refresh: refresh(clientId) })).state;
}

/** RPT-01: who writes it and how often. */
export async function changeReportDeadline(clientId: string, scheduleId: string, prev: FormState, form: FormData): Promise<FormState> {
  const body = { writerId: form.get("writerId"), everyMonths: everyOf(form) };
  return (await submit(prev, form, { path: `/report-deadlines/${encodeURIComponent(scheduleId)}`, method: "PATCH", body, refresh: refresh(clientId) })).state;
}

/** RPT-01: stop a schedule. */
export async function stopReportDeadline(clientId: string, scheduleId: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await submit(prev, form, { path: `/report-deadlines/${encodeURIComponent(scheduleId)}/stop`, method: "POST", refresh: refresh(clientId) })).state;
}
