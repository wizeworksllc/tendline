import { cache } from "react";
import type { MyCalendar } from "@tendline/contracts";
import { api } from "@/lib/api";

/**
 * CAL-02 (D-86): the signed-in person's own calendar, or null while the
 * agency's calendar_sync switch is off (the API answers 404). Once per request.
 */
export const getMyCalendar = cache(async (): Promise<MyCalendar | null> => {
  const res = await api("/me/calendar");
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /me/calendar failed with ${res.status}`);
  return (await res.json()) as MyCalendar;
});
