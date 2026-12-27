import { cache } from "react";
import type { MyTimeOff, TimeOffCalendar, TimeOffReview, TimeOffReviewView } from "@tendline/contracts";
import { listSize } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PTO-01, PTO-04: the signed-in person's own requests, and the kinds they may ask for. */
export const getMyTimeOff = cache(async (): Promise<MyTimeOff> => {
  const res = await api("/me/time-off");
  if (!res.ok) throw new Error(`GET /me/time-off failed with ${res.status}`);
  return (await res.json()) as MyTimeOff;
});

/** PTO-02, D-159: a page of the requests the reader decides, in one view. */
export async function getTimeOffReview(f: { view: TimeOffReviewView; staff?: string | undefined; sort?: string | undefined; size?: string | undefined; page?: string | undefined }): Promise<TimeOffReview> {
  const res = await api(`/time-off?${new URLSearchParams(Object.entries({ ...f, size: String(listSize(f.size)) }).filter(([, v]) => v) as [string, string][])}`);
  if (!res.ok) throw new Error(`GET /time-off failed with ${res.status}`);
  return (await res.json()) as TimeOffReview;
}

/** PTO-04: one month of approved time off, by day. */
export async function getTimeOffCalendar(month?: string): Promise<TimeOffCalendar> {
  const res = await api(`/time-off/calendar${month && /^\d{4}-\d{2}$/.test(month) ? `?month=${month}` : ""}`);
  if (!res.ok) throw new Error(`GET /time-off/calendar failed with ${res.status}`);
  return (await res.json()) as TimeOffCalendar;
}
