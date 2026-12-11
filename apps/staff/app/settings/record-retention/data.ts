import type { RetentionPage } from "@tendline/contracts";
import { api } from "@/lib/api";

/** Q-14: the Owner's retention rules and the discharged clients' records by their keep-until date. */
export async function getRetention(): Promise<RetentionPage> {
  const res = await api("/settings/retention");
  if (!res.ok) throw new Error(`GET /settings/retention failed with ${res.status}`);
  return (await res.json()) as RetentionPage;
}
