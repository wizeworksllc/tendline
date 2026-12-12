"use server";

import type { ReportEmailEvery, ReportName, ReportScheduleInput } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** DASH-05: start, change or stop the email about one report. */
export async function saveSchedule(report: ReportName, prev: FormState, form: FormData): Promise<FormState> {
  const every = String(form.get("every") ?? "");
  const body: ReportScheduleInput = { every: every ? (every as ReportEmailEvery) : null };
  return (await submit(prev, form, { path: `/me/report-schedules/${report}`, method: "PUT", body, refresh: `/reports/${report}` })).state;
}
