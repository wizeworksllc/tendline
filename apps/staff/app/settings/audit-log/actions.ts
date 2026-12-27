"use server";

import type { AuditLog, AuditSearch } from "@tendline/contracts";
import { api } from "@/lib/api";

/** PLAT-03: the entries that hold the words typed. They go in the request's body, so a client's name is never in an address or a log. */
export async function findEntries(q: AuditSearch): Promise<AuditLog> {
  const res = await api("/settings/audit/search", { method: "POST", body: JSON.stringify(q) });
  if (!res.ok) throw new Error(`POST /settings/audit/search failed with ${res.status}`);
  return (await res.json()) as AuditLog;
}
