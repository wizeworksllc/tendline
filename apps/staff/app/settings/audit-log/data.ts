import { AUDIT_CUSTOM_MAX_DAYS, AUDIT_QUERY, type AuditLog } from "@tendline/contracts";
import { api } from "@/lib/api";
import { shiftDay } from "@/lib/visits";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The audit log's filters that are set in the address. Anything else is dropped before it reaches the API. */
export function auditQuery(raw: Record<string, string | string[] | undefined>): Record<string, string> {
  const q: Record<string, string> = Object.fromEntries(
    AUDIT_QUERY.flatMap((k) => {
      const v = raw[k];
      return typeof v === "string" && v ? [[k, v.slice(0, 64)]] : [];
    }),
  );
  if (!q.from && !q.to) return q;
  // Two days picked by hand: in order, and no longer than the API reads. The bar shows the days that are used.
  const real = (d: string | undefined) => !!d && DAY.test(d) && !Number.isNaN(Date.parse(d));
  const { from, to, ...rest } = q;
  if (!real(from) || !real(to)) return rest;
  const [first, last] = from! <= to! ? [from!, to!] : [to!, from!];
  const longest = shiftDay(last, 1 - AUDIT_CUSTOM_MAX_DAYS);
  return { ...rest, from: first < longest ? longest : first, to: last };
}

export async function getAuditLog(query: Record<string, string>): Promise<AuditLog> {
  const q = new URLSearchParams(query);
  const res = await api(`/settings/audit${q.size ? `?${q}` : ""}`);
  if (!res.ok) throw new Error(`GET /settings/audit failed with ${res.status}`);
  return (await res.json()) as AuditLog;
}
