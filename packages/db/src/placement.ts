// TEN-09: which database holds each agency's data. The shared database's
// platform.tenants is the routing table (0047_placement.sql). A service makes
// one Placement for its shared connection and hands it to usePlacement; from
// then on withTenant opens every agency's transaction in that agency's own
// database, so no route or job changes when an agency moves.
//
// Platform data (agencies, addresses, branding) and sign-in data (auth.*)
// always stay in the shared database. A dedicated database holds the same
// schema, the agency's own rows, its platform.tenants row and a key-only row
// in auth.user for each sign-in its rows point to (mirrorUser).
import { sql } from "drizzle-orm";
import { connect, type Connection, type Db } from "./client.ts";

/** How long a service keeps one lookup. A move waits longer than this before it copies. */
export const PLACEMENT_TTL_MS = 5_000;

const REF = /^[a-z][a-z0-9_]{0,39}$/;

export interface Home {
  /** The connection that holds the agency's data. */
  db: Db;
  /** True while the agency is moving: reads work, changes are refused. */
  readOnly: boolean;
  /** The agency's time zone, read from the shared database. */
  timeZone: string | null;
}

export interface PlacementOptions {
  /** The app role's address for a dedicated database, by its database_ref. */
  urlFor: (ref: string) => string | undefined;
  ttlMs?: number;
}

/** The environment variable that holds a dedicated database's address for services. */
export function appUrlVariable(ref: string): string {
  return `TENANT_DATABASE_URL_${ref.toUpperCase()}`;
}

/** The environment variable that holds a dedicated database's owner address, for migrations and moves. */
export function ownerUrlVariable(ref: string): string {
  return `TENANT_DATABASE_OWNER_URL_${ref.toUpperCase()}`;
}

/** Every dedicated database named in the environment, by its database_ref. */
export function dedicatedRefs(env: NodeJS.ProcessEnv, variable: (ref: string) => string = ownerUrlVariable): string[] {
  const prefix = variable("x").slice(0, -1);
  return Object.keys(env)
    .filter((k) => k.startsWith(prefix) && env[k])
    .map((k) => k.slice(prefix.length).toLowerCase())
    .filter((ref) => REF.test(ref))
    .sort();
}

interface Seen {
  at: number;
  ref: string | null;
  moving: boolean;
  timeZone: string | null;
}

export class Placement {
  readonly shared: Db;
  private readonly urlFor: (ref: string) => string | undefined;
  private readonly ttlMs: number;
  private readonly pools = new Map<string, Connection>();
  private readonly seen = new Map<string, Seen>();

  constructor(shared: Db, options: PlacementOptions) {
    this.shared = shared;
    this.urlFor = options.urlFor;
    this.ttlMs = options.ttlMs ?? PLACEMENT_TTL_MS;
  }

  async home(tenantId: string): Promise<Home> {
    let s = this.seen.get(tenantId);
    if (!s || Date.now() - s.at > this.ttlMs) {
      const [row] = await this.shared.execute<{ database_ref: string | null; moving: boolean; time_zone: string | null }>(
        sql`select * from platform.tenant_home(${tenantId}::uuid)`,
      );
      s = { at: Date.now(), ref: row?.database_ref ?? null, moving: row?.moving ?? false, timeZone: row?.time_zone ?? null };
      this.seen.set(tenantId, s);
    }
    return { db: s.ref ? this.pool(s.ref) : this.shared, readOnly: s.moving, timeZone: s.timeZone };
  }

  private pool(ref: string): Db {
    let p = this.pools.get(ref);
    if (!p) {
      const url = this.urlFor(ref);
      // The name only: the address holds a password.
      if (!url) throw new Error(`No address for dedicated database ${ref}: set ${appUrlVariable(ref)}`);
      p = connect(url);
      this.pools.set(ref, p);
    }
    return p.db;
  }

  /** PLAT-07: the agency's time zone changed; the next transaction reads it again. */
  forget(tenantId: string): void {
    this.seen.delete(tenantId);
  }

  async close(): Promise<void> {
    await Promise.all([...this.pools.values()].map((p) => p.close()));
    this.pools.clear();
  }
}

/** A Placement whose dedicated databases are named by TENANT_DATABASE_URL_<REF>. */
export function placementFromEnv(shared: Db, env: NodeJS.ProcessEnv = process.env): Placement {
  return new Placement(shared, { urlFor: (ref) => env[appUrlVariable(ref)] });
}

const placements = new WeakMap<Db, Placement>();

/** From now on, withTenant on this shared connection opens each agency's transaction in its own database. */
export function usePlacement(shared: Db, placement: Placement): void {
  placements.set(shared, placement);
}

/** PLAT-07: read one agency's home again on its next transaction, after its time zone changes. */
export function forgetHome(db: Db, tenantId: string): void {
  placements.get(db)?.forget(tenantId);
}

/** Where one agency's data is. Without usePlacement, every agency is in `db`. */
export async function homeOf(db: Db, tenantId: string): Promise<Home> {
  const p = placements.get(db);
  return p ? p.home(tenantId) : { db, readOnly: false, timeZone: null };
}

/**
 * A sign-in user that an agency's rows point to (app.staff.user_id,
 * app.client_contacts.user_id). In a dedicated database the user is a key
 * only: the name, email and password stay in the shared database.
 */
export async function mirrorUser(shared: Db, tenantId: string, userId: string): Promise<void> {
  const home = await homeOf(shared, tenantId);
  if (home.db === shared) return;
  await home.db.execute(sql`
    insert into auth."user" (id, name, email) values (${userId}::uuid, 'key only', ${`${userId}@key-only.invalid`})
    on conflict (id) do nothing`);
}

/**
 * The agency's addresses (platform.current_tenant_domains), read from the
 * shared database, which keeps them wherever the agency's data lives. Only
 * connected ones unless `all` (TEN-02): a link built from an address whose
 * DNS has not checked out would go nowhere.
 */
export async function domainsOf(
  shared: Db,
  tenantId: string,
  { all = false }: { all?: boolean } = {},
): Promise<{ host: string; kind: string; is_primary: boolean; verified: boolean }[]> {
  const rows = await shared.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
    return [...(await tx.execute<{ host: string; kind: string; is_primary: boolean; verified: boolean }>(sql`select * from platform.current_tenant_domains()`))];
  });
  return all ? rows : rows.filter((d) => d.verified);
}
