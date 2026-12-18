// TEN-09: moves one agency's data between the shared database and a dedicated
// one (or back), with no code change. Run as the owner, by a person, from the
// runbook (docs/05-delivery/operations.md, "Move an agency's data").
//
//   1. The target gets the same schema (migrate).
//   2. Changes for the agency pause: its transactions turn read-only once
//      every service has seen moving_since (twice the lookup time).
//   3. In one transaction on the target: the agency's platform.tenants row,
//      a key-only auth.user row for each sign-in its rows point to, then
//      every app table in foreign-key order, read from one snapshot.
//   4. Each table is compared on both sides: row count and a hash of the rows.
//   5. The routing row changes and changes resume, now in the new place.
//
// Every read names the agency itself: the owner has BYPASSRLS, so row-level
// security would not keep the other agencies' rows out.
//
// A failure before step 5 resumes changes in the old place and leaves the
// route alone. The old copy stays until purgeTenantCopy removes it.
import postgres from "postgres";
import { migrate } from "./migrate.ts";
import { PLACEMENT_TTL_MS } from "./placement.ts";

type Sql = postgres.Sql;
type TxSql = postgres.TransactionSql;

const REF = /^[a-z][a-z0-9_]{0,39}$/;
const NAME = /^[a-z_][a-z0-9_]*$/;
/** Rows per insert. A table that points to itself goes in one insert, so its links hold. */
const BATCH = 500;

export interface MoveOptions {
  /** The shared database's owner address: it holds the routing table. */
  sharedOwnerUrl: string;
  /** A dedicated database's owner address, by its database_ref. */
  ownerUrlFor: (ref: string) => string | undefined;
  slug: string;
  /** A database_ref, or null for the shared database. */
  to: string | null;
  /** The wait after pausing changes. Default: twice the services' lookup time, and a second. */
  settleMs?: number;
  log?: (line: string) => void;
}

export interface MoveReport {
  tenantId: string;
  from: string | null;
  to: string | null;
  tables: { table: string; rows: number }[];
}

interface Table {
  name: string;
  columns: string[];
  pointsToItself: boolean;
}

interface Agency {
  id: string;
  ref: string | null;
  moving: boolean;
}

const where = (ref: string | null) => ref ?? "the shared database";

function open(url: string): Sql {
  return postgres(url, { max: 1, onnotice: () => {} });
}

function quoted(name: string): string {
  if (!NAME.test(name)) throw new Error(`Unexpected table or column name: ${name}`);
  return `"${name}"`;
}

async function agency(shared: Sql, slug: string): Promise<Agency> {
  const [row] = await shared<{ id: string; database_ref: string | null; moving: boolean }[]>`
    select id, database_ref, moving_since is not null as moving from platform.tenants where slug = ${slug}`;
  if (!row) throw new Error(`No agency with the slug ${slug}`);
  return { id: row.id, ref: row.database_ref, moving: row.moving };
}

function urlOf(o: Pick<MoveOptions, "sharedOwnerUrl" | "ownerUrlFor">, ref: string | null): string {
  if (ref === null) return o.sharedOwnerUrl;
  if (!REF.test(ref)) throw new Error(`Not a database name: ${ref}`);
  const url = o.ownerUrlFor(ref);
  if (!url) throw new Error(`No owner address for dedicated database ${ref}: set TENANT_DATABASE_OWNER_URL_${ref.toUpperCase()}`);
  return url;
}

/** Every app table, parents before children. A loop between two tables stops the move. */
async function tablesInOrder(sql: Sql): Promise<Table[]> {
  const tables = await sql<{ name: string }[]>`
    select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'app' and c.relkind in ('r', 'p') order by c.relname`;
  const links = await sql<{ child: string; parent: string; parent_schema: string }[]>`
    select ch.relname as child, pa.relname as parent, pn.nspname as parent_schema
    from pg_constraint k
    join pg_class ch on ch.oid = k.conrelid join pg_namespace cn on cn.oid = ch.relnamespace
    join pg_class pa on pa.oid = k.confrelid join pg_namespace pn on pn.oid = pa.relnamespace
    where k.contype = 'f' and cn.nspname = 'app'`;
  const outside = links.filter((l) => l.parent_schema !== "app" && !(l.parent_schema === "platform" && l.parent === "tenants") && !(l.parent_schema === "auth" && l.parent === "user"));
  if (outside.length) throw new Error(`app.${outside[0]!.child} points to ${outside[0]!.parent_schema}.${outside[0]!.parent}, which a move does not copy`);

  const names = tables.map((t) => t.name);
  const parents = new Map(names.map((n) => [n, new Set<string>()]));
  const self = new Set<string>();
  for (const l of links) {
    if (l.parent_schema !== "app") continue;
    if (l.child === l.parent) self.add(l.child);
    else parents.get(l.child)!.add(l.parent);
  }
  const order: string[] = [];
  const left = new Set(names);
  while (left.size) {
    const ready = [...left].filter((n) => [...parents.get(n)!].every((p) => !left.has(p)));
    if (!ready.length) throw new Error(`These tables point to each other in a loop: ${[...left].join(", ")}`);
    for (const n of ready) {
      order.push(n);
      left.delete(n);
    }
  }
  const columns = await sql<{ table_name: string; column_name: string }[]>`
    select table_name, column_name from information_schema.columns
    where table_schema = 'app' and is_generated = 'NEVER' and identity_generation is distinct from 'ALWAYS'
    order by table_name, ordinal_position`;
  return order.map((name) => ({
    name,
    columns: columns.filter((c) => c.table_name === name).map((c) => c.column_name),
    pointsToItself: self.has(name),
  }));
}

/** The columns in app tables that hold a sign-in user's id. */
async function userColumns(sql: Sql): Promise<{ table: string; column: string }[]> {
  return sql<{ table: string; column: string }[]>`
    select ch.relname as table, a.attname as column
    from pg_constraint k
    join pg_class ch on ch.oid = k.conrelid join pg_namespace cn on cn.oid = ch.relnamespace
    join pg_class pa on pa.oid = k.confrelid join pg_namespace pn on pn.oid = pa.relnamespace
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and cn.nspname = 'app' and pn.nspname = 'auth' and pa.relname = 'user'`;
}

async function asAgency(tx: TxSql, tenantId: string): Promise<void> {
  await tx`select set_config('app.tenant_id', ${tenantId}, true)`;
}

/** Row count and a hash of every row of the agency, per table. */
async function fingerprint(sql: Sql, tenantId: string, tables: Table[]): Promise<Map<string, { rows: number; hash: string }>> {
  return sql.begin("isolation level repeatable read read only", async (tx) => {
    await asAgency(tx, tenantId);
    const out = new Map<string, { rows: number; hash: string }>();
    for (const t of tables) {
      const [r] = await tx.unsafe<{ rows: number; hash: string }[]>(
        `select count(*)::int as rows, md5(coalesce(string_agg(t::text, '|' order by t::text), '')) as hash from app.${quoted(t.name)} t where t.tenant_id = $1`,
        [tenantId],
      );
      out.set(t.name, r!);
    }
    return out;
  });
}

async function copy(source: Sql, target: Sql, sharedRow: string, tenantId: string, tables: Table[], log: (l: string) => void): Promise<void> {
  const users = await userColumns(source);
  await source.begin("isolation level repeatable read read only", async (src) => {
    await asAgency(src, tenantId);
    await target.begin(async (dst) => {
      await asAgency(dst, tenantId);
      // The agency's row, for the tenant_id links. Its settings are read from the shared database.
      await dst`insert into platform.tenants select * from json_populate_record(null::platform.tenants, ${sharedRow}::text::json) on conflict (id) do nothing`;
      // A key-only row for each sign-in the agency's rows point to: sign-in itself stays shared.
      for (const u of users) {
        const ids = await src.unsafe<{ id: string }[]>(`select distinct ${quoted(u.column)} as id from app.${quoted(u.table)} where tenant_id = $1 and ${quoted(u.column)} is not null`, [tenantId]);
        for (const { id } of ids) {
          await dst`insert into auth."user" (id, name, email) values (${id}::uuid, 'key only', ${`${id}@key-only.invalid`}) on conflict (id) do nothing`;
        }
      }
      for (const t of tables) {
        const table = `app.${quoted(t.name)}`;
        const cols = t.columns.map(quoted).join(", ");
        // Insert rules (such as "no more than five pins") were checked when each row was first written.
        await dst.unsafe(`alter table ${table} disable trigger user`);
        let rows = 0;
        const put = async (batch: { r: string }[]) => {
          if (!batch.length) return;
          await dst.unsafe(`insert into ${table} (${cols}) select ${cols} from json_populate_recordset(null::${table}, $1::text::json)`, [`[${batch.map((b) => b.r).join(",")}]`]);
          rows += batch.length;
        };
        const read = `select row_to_json(t)::text as r from ${table} t where t.tenant_id = $1`;
        if (t.pointsToItself) await put(await src.unsafe<{ r: string }[]>(read, [tenantId]));
        else for await (const batch of src.unsafe<{ r: string }[]>(read, [tenantId]).cursor(BATCH)) await put(batch);
        await dst.unsafe(`alter table ${table} enable trigger user`);
        if (rows) log(`copied ${t.name}: ${rows}`);
      }
    });
  });
}

/** Moves one agency's data. Read the comment at the top of this file first. */
export async function moveTenant(o: MoveOptions): Promise<MoveReport> {
  const log = o.log ?? (() => {});
  const shared = open(o.sharedOwnerUrl);
  try {
    const a = await agency(shared, o.slug);
    if (a.moving) throw new Error(`A move of ${o.slug} is already under way, or one stopped part way. Check both databases, then clear platform.tenants.moving_since by hand`);
    if (a.ref === o.to) throw new Error(`${o.slug} is already in ${where(o.to)}`);
    const fromUrl = urlOf(o, a.ref);
    const toUrl = urlOf(o, o.to);

    log(`schema of ${where(o.to)}: ${(await migrate(toUrl)).length} migrations applied`);
    const source = open(fromUrl);
    const target = open(toUrl);
    try {
      const tables = await tablesInOrder(source);
      const before = await fingerprint(target, a.id, tables);
      const full = [...before].find(([, f]) => f.rows > 0);
      if (full) throw new Error(`${where(o.to)} already holds rows of ${o.slug} (app.${full[0]}). Remove them first: move-tenant purge ${o.slug} --from ${o.to ?? "shared"}`);

      await shared`update platform.tenants set moving_since = now() where id = ${a.id}`;
      log(`changes paused for ${o.slug}`);
      try {
        await new Promise((r) => setTimeout(r, o.settleMs ?? 2 * PLACEMENT_TTL_MS + 1_000));
        const [row] = await shared<{ r: string }[]>`select row_to_json(t)::text as r from platform.tenants t where id = ${a.id}`;
        await copy(source, target, row!.r, a.id, tables, log);

        const was = await fingerprint(source, a.id, tables);
        const now = await fingerprint(target, a.id, tables);
        for (const t of tables) {
          const x = was.get(t.name)!;
          const y = now.get(t.name)!;
          if (x.rows !== y.rows || x.hash !== y.hash) throw new Error(`app.${t.name} differs after the copy (${x.rows} rows before, ${y.rows} after). Nothing was switched; remove the copy with move-tenant purge ${o.slug} --from ${o.to ?? "shared"}`);
        }
        await shared`
          update platform.tenants set placement = ${o.to ? "dedicated" : "shared"}, database_ref = ${o.to}, moving_since = null
          where id = ${a.id}`;
        log(`${o.slug} now lives in ${where(o.to)}; changes resumed`);
        return { tenantId: a.id, from: a.ref, to: o.to, tables: tables.map((t) => ({ table: t.name, rows: was.get(t.name)!.rows })) };
      } catch (e) {
        await shared`update platform.tenants set moving_since = null where id = ${a.id}`;
        log(`changes resumed for ${o.slug} in ${where(a.ref)}`);
        throw e;
      }
    } finally {
      await source.end({ timeout: 5 });
      await target.end({ timeout: 5 });
    }
  } finally {
    await shared.end({ timeout: 5 });
  }
}

/**
 * Deletes the copy an agency left behind after a move (or a failed one). It
 * refuses the database the agency lives in now. Every table is cleared in one
 * transaction, which holds each table for the length of it: run it when the
 * agencies on that database are quiet.
 */
export async function purgeTenantCopy(o: Pick<MoveOptions, "sharedOwnerUrl" | "ownerUrlFor" | "slug" | "log"> & { from: string | null }): Promise<{ table: string; rows: number }[]> {
  const log = o.log ?? (() => {});
  const shared = open(o.sharedOwnerUrl);
  try {
    const a = await agency(shared, o.slug);
    if (a.moving) throw new Error(`${o.slug} is moving now. Wait for the move to end`);
    if (a.ref === o.from) throw new Error(`${o.slug} lives in ${where(o.from)}. That copy is the real one and is never purged`);
    const sql = open(urlOf(o, o.from));
    try {
      const tables = (await tablesInOrder(sql)).reverse();
      return await sql.begin(async (tx) => {
        await asAgency(tx, a.id);
        const out: { table: string; rows: number }[] = [];
        for (const t of tables) {
          const table = `app.${quoted(t.name)}`;
          // Keep-forever rules (audit log, signed notes) guard the live copy, not this one.
          await tx.unsafe(`alter table ${table} disable trigger user`);
          const gone = await tx.unsafe(`delete from ${table} where tenant_id = $1`, [a.id]);
          await tx.unsafe(`alter table ${table} enable trigger user`);
          if (gone.count) log(`removed ${t.name}: ${gone.count}`);
          out.push({ table: t.name, rows: gone.count });
        }
        return out;
      });
    } finally {
      await sql.end({ timeout: 5 });
    }
  } finally {
    await shared.end({ timeout: 5 });
  }
}
