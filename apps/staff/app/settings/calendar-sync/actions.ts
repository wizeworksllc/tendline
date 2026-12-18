"use server";

import { CALENDAR_PROVIDERS, type CalendarProvider } from "@tendline/contracts";
import type { FormState } from "@/lib/form-state";
import { submit } from "@/lib/submit";

/** CAL-01: whether staff may connect a calendar, and with which providers. The API says what is wrong. */
export async function updateCalendarSync(prev: FormState, form: FormData): Promise<FormState> {
  const providers = form
    .getAll("providers")
    .map(String)
    .filter((p): p is CalendarProvider => CALENDAR_PROVIDERS.includes(p as CalendarProvider));
  const body = { enabled: form.get("enabled") === "on", providers };
  return (await submit(prev, form, { path: "/settings/calendar-sync", method: "PUT", body, refresh: "/settings/calendar-sync" })).state;
}
