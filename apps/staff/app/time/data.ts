import { cache } from "react";
import type { MyTime, TimeReview, TimeReviewView } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TIME-01: the signed-in person's own time outside visits, and the kinds they may log. */
export const getMyTime = cache(async (): Promise<MyTime> => {
  const res = await api("/me/time");
  if (!res.ok) throw new Error(`GET /me/time failed with ${res.status}`);
  return (await res.json()) as MyTime;
});

/** TIME-03: the time the reader approves, in one view. */
export async function getTimeReview(view: TimeReviewView, staff?: string): Promise<TimeReview> {
  const q = new URLSearchParams({ view, ...(staff ? { staff } : {}) });
  const res = await api(`/time?${q}`);
  if (!res.ok) throw new Error(`GET /time failed with ${res.status}`);
  return (await res.json()) as TimeReview;
}
