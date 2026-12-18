import type { TimeOffKind } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PTO-01: the agency's kinds of time off, switched off ones too. */
export async function getTimeOffKinds(): Promise<TimeOffKind[]> {
  const res = await api("/settings/time-off-kinds");
  if (!res.ok) throw new Error(`GET /settings/time-off-kinds failed with ${res.status}`);
  return ((await res.json()) as { items: TimeOffKind[] }).items;
}
