// TEN-02 (0104): an agency's own web addresses, as its Owner manages them on
// Settings: Domains. Every call runs in the shared database, where the
// routing rows live, scoped to the one agency through the platform functions.
import { sql } from "drizzle-orm";
import type { Db, Tx } from "./client.ts";

export interface AgencyDomainRow {
  id: string;
  host: string;
  kind: "app" | "field" | "portal" | "website" | "card";
  isPrimary: boolean;
  verifiedAt: Date | null;
  verifyToken: string;
  checkedAt: Date | null;
  checkState: "connected" | "waiting" | "wrong" | null;
  checkProblems: { code: string; found: string | null }[];
  createdAt: Date;
}

/** One transaction as the agency, on the shared database. */
function asAgency<T>(shared: Db, tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return shared.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
    return fn(tx);
  });
}

const stamp = (v: Date | string | null) => (v === null ? null : new Date(v));

export async function agencyDomains(shared: Db, tenantId: string): Promise<AgencyDomainRow[]> {
  const rows = await asAgency(shared, tenantId, (tx) =>
    tx.execute<{
      id: string;
      host: string;
      kind: AgencyDomainRow["kind"];
      is_primary: boolean;
      verified_at: string | null;
      verify_token: string;
      checked_at: string | null;
      check_state: AgencyDomainRow["checkState"];
      check_problems: AgencyDomainRow["checkProblems"];
      created_at: string;
    }>(sql`select * from platform.agency_domains()`),
  );
  return rows.map((r) => ({
    id: r.id,
    host: r.host,
    kind: r.kind,
    isPrimary: r.is_primary,
    verifiedAt: stamp(r.verified_at),
    verifyToken: r.verify_token,
    checkedAt: stamp(r.checked_at),
    checkState: r.check_state,
    checkProblems: r.check_problems,
    createdAt: new Date(r.created_at),
  }));
}

/** Another agency holds this address, verified. Says nothing about which. */
export async function domainHeldElsewhere(shared: Db, tenantId: string, host: string): Promise<boolean> {
  const [row] = await asAgency(shared, tenantId, (tx) => tx.execute<{ held: boolean }>(sql`select platform.domain_held_elsewhere(${host}) as held`));
  return row!.held;
}

/** The new address's id. Throws a unique violation (23505) when the agency already has it. */
export async function addAgencyDomain(shared: Db, tenantId: string, host: string, kind: string): Promise<string> {
  const [row] = await asAgency(shared, tenantId, (tx) => tx.execute<{ id: string }>(sql`select platform.agency_add_domain(${host}, ${kind}) as id`));
  return row!.id;
}

/**
 * Saves a DNS check's result; "connected" verifies the address. True when this
 * check verified it. Throws a unique violation (23505) when another agency
 * verified the same address first.
 */
export async function recordAgencyDomainCheck(
  shared: Db,
  tenantId: string,
  id: string,
  state: "connected" | "waiting" | "wrong",
  problems: { code: string; found: string | null }[],
): Promise<boolean> {
  const [row] = await asAgency(shared, tenantId, (tx) =>
    tx.execute<{ now: boolean }>(sql`select platform.agency_record_domain_check(${id}::uuid, ${state}, ${JSON.stringify(problems)}::jsonb) as now`),
  );
  return row!.now;
}

/** The host removed. Throws 23514 for a live agency's last working staff app address, P0002 for no such address. */
export async function removeAgencyDomain(shared: Db, tenantId: string, id: string): Promise<string> {
  const [row] = await asAgency(shared, tenantId, (tx) => tx.execute<{ host: string }>(sql`select platform.agency_remove_domain(${id}::uuid) as host`));
  return row!.host;
}
