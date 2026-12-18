import type { TimeKind } from "@tendline/contracts";
import { api } from "@/lib/api";

/** TIME-01: the agency's kinds of time outside visits, switched off ones too. */
export async function getTimeKinds(): Promise<TimeKind[]> {
  const res = await api("/settings/time-kinds");
  if (!res.ok) throw new Error(`GET /settings/time-kinds failed with ${res.status}`);
  return ((await res.json()) as { items: TimeKind[] }).items;
}
