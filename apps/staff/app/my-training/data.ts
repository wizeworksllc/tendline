import { cache } from "react";
import type { MyTraining } from "@tendline/contracts";
import { api } from "@/lib/api";

/** LMS-02: the signed-in person's own courses. Fetched once per request. */
export const getMyTraining = cache(async (): Promise<MyTraining> => {
  const res = await api("/me/training");
  if (!res.ok) throw new Error(`GET /me/training failed with ${res.status}`);
  return (await res.json()) as MyTraining;
});
