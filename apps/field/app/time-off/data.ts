import { cache } from "react";
import type { MyTimeOff } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PTO-01, PTO-04: the signed-in person's own requests and history. Fetched once per request. */
export const getMyTimeOff = cache(async (): Promise<MyTimeOff> => {
  const res = await api("/me/time-off");
  if (!res.ok) throw new Error(`GET /me/time-off failed with ${res.status}`);
  return (await res.json()) as MyTimeOff;
});
