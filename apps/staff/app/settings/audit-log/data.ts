import { AUDIT_QUERY, type AuditLog } from "@tendline/contracts";
import { api } from "@/lib/api";

/** The audit log's filters that are set in the address. Anything else is dropped before it reaches the API. */
export function auditQuery(raw: Record<string, string | string[] | undefined>): Record<string, string> {
  return Object.fromEntries(
    AUDIT_QUERY.flatMap((k) => {
      const v = raw[k];
      return typeof v === "string" && v ? [[k, v.slice(0, 64)]] : [];
    }),
  );
}

export async function getAuditLog(query: Record<string, string>): Promise<AuditLog> {
  const q = new URLSearchParams(query);
  const res = await api(`/settings/audit${q.size ? `?${q}` : ""}`);
  if (!res.ok) throw new Error(`GET /settings/audit failed with ${res.status}`);
  return (await res.json()) as AuditLog;
}
