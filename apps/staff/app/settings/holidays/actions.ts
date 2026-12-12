"use server";

import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

const BASE = "/settings/holidays";

const send = (prev: FormState, form: FormData, path: string, method: string, body?: unknown) =>
  submit(prev, form, { path, method, body, refresh: BASE });

const holiday = (form: FormData) => ({ day: String(form.get("day") ?? ""), name: String(form.get("name") ?? ""), policy: String(form.get("policy") ?? "") });

/** PLAT-07: a day the agency is closed. */
export async function addHoliday(prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, BASE, "POST", holiday(form))).state;
}

/** PLAT-07: move or rename a holiday that is still to come. */
export async function updateHoliday(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, `${BASE}/${encodeURIComponent(id)}`, "PATCH", holiday(form))).state;
}

/** PLAT-07: remove a holiday that is still to come. */
export async function removeHoliday(id: string, prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, `${BASE}/${encodeURIComponent(id)}`, "DELETE")).state;
}

/** PLAT-07: the year before's holidays, on their dates in this year. */
export async function copyHolidays(year: number, prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, `${BASE}/copy`, "POST", { year })).state;
}

/** PLAT-07: whether crisis visits may be booked on a crisis-only holiday. */
export async function setHolidayCrisisVisits(prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, "/settings/rules", "PATCH", { holidayCrisisVisits: form.get("on") === "true" })).state;
}

/** PLAT-07, DASH-04: whether holidays lower the month's hour targets. */
export async function setHolidaysLowerTargets(prev: FormState, form: FormData): Promise<FormState> {
  return (await send(prev, form, "/settings/rules", "PATCH", { holidaysLowerTargets: form.get("on") === "true" })).state;
}
