import { cache } from "react";
import type { MySupervision } from "@tendline/contracts";
import { api } from "@/lib/api";

const MONTH = /^\d{4}-\d{2}$/;

/** SUP-03 (D-85): the signed-in person's own supervision, for a month the API lists, else this month. Fetched once per request. */
export const getMySupervision = cache(async (month?: string): Promise<MySupervision> => {
  const res = await api(month && MONTH.test(month) ? `/me/supervision?month=${month}` : "/me/supervision");
  if (!res.ok) throw new Error(`GET /me/supervision failed with ${res.status}`);
  return (await res.json()) as MySupervision;
});
