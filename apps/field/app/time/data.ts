import { cache } from "react";
import type { MyTime } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TIME-01: the signed-in person's own time outside visits. Fetched once per request. */
export const getMyTime = cache(async (): Promise<MyTime> => {
  const res = await api("/me/time");
  if (!res.ok) throw new Error(`GET /me/time failed with ${res.status}`);
  return (await res.json()) as MyTime;
});
