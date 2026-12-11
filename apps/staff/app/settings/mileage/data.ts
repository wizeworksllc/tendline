import type { MileagePage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** EXP-04, PLAT-07: the rates per mile and the mileage rules. */
export async function getMileage(): Promise<MileagePage> {
  const res = await api("/settings/mileage");
  if (!res.ok) throw new Error(`GET /settings/mileage failed with ${res.status}`);
  return (await res.json()) as MileagePage;
}
