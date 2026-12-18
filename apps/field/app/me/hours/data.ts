import { cache } from "react";
import type { StaffAvailability } from "@tendline/contracts";
import { api } from "@/lib/api";

/** SCHED-03: the hours the signed-in person can work. Fetched once per request. */
export const getMyHours = cache(async (): Promise<StaffAvailability> => {
  const res = await api("/me/availability");
  if (!res.ok) throw new Error(`GET /me/availability failed with ${res.status}`);
  return (await res.json()) as StaffAvailability;
});
