"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { CALENDAR_PROVIDERS, type CalendarProvider, type CalendarStart } from "@tendline/contracts";
import { api } from "@/lib/api";

const PAGE = "/settings/calendar";

/** CAL-02: off to the provider to allow access; it sends the person back to the callback. */
export async function connectCalendar(form: FormData): Promise<void> {
  const provider = String(form.get("provider") ?? "") as CalendarProvider;
  if (!CALENDAR_PROVIDERS.includes(provider)) redirect(`${PAGE}?calendar=failed`);
  const res = await api("/me/calendar/start", { method: "POST", body: JSON.stringify({ provider, app: "field" }) });
  if (!res.ok) redirect(`${PAGE}?calendar=failed`);
  redirect(((await res.json()) as CalendarStart).url);
}

/** CAL-02: Tendline takes its events back out. */
export async function disconnectCalendar(): Promise<void> {
  const res = await api("/me/calendar", { method: "DELETE" });
  if (!res.ok) throw new Error(`DELETE /me/calendar failed with ${res.status}`);
  revalidatePath("/settings");
  redirect(`${PAGE}?calendar=disconnected`);
}

/** CAL-03: sync again after a problem. A refusal is kept on the connection and shown on the page. */
export async function retryCalendar(): Promise<void> {
  const res = await api("/me/calendar/sync", { method: "POST" });
  if (!res.ok && res.status !== 409) throw new Error(`POST /me/calendar/sync failed with ${res.status}`);
  revalidatePath(PAGE);
}
