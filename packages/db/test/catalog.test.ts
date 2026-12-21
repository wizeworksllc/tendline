// The "migrations-rls" build check (TEN-01). Reads the migrated catalog, so it
// catches a table however it was created.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createTestDatabase, type TestDatabase } from "../src/testing.ts";

let t: TestDatabase;
beforeAll(async () => { t = await createTestDatabase(); });
afterAll(async () => { await t?.drop(); });

const rows = <T extends Record<string, unknown>>(q: ReturnType<typeof sql>) => t.owner.db.execute<T>(q);

describe("every table in schema app is tenant-owned", () => {
  it("has app tables to check", async () => {
    const r = await rows<{ n: number }>(sql`select count(*)::int as n from pg_tables where schemaname = 'app'`);
    expect(r[0]!.n).toBeGreaterThan(0);
  });

  it("has tenant_id uuid NOT NULL", async () => {
    const bad = await rows<{ table: string }>(sql`
      select c.relname as table from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r'
        and not exists (select 1 from information_schema.columns col
          where col.table_schema = 'app' and col.table_name = c.relname
            and col.column_name = 'tenant_id' and col.data_type = 'uuid' and col.is_nullable = 'NO')`);
    expect(bad).toEqual([]);
  });

  it("has row-level security enabled AND forced", async () => {
    const bad = await rows<{ table: string }>(sql`
      select c.relname as table from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity)`);
    expect(bad).toEqual([]);
  });

  it("has the tenant_isolation policy on tenant_id", async () => {
    const bad = await rows<{ table: string }>(sql`
      select c.relname as table from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r'
        and not exists (select 1 from pg_policies p where p.schemaname = 'app' and p.tablename = c.relname
          and p.policyname = 'tenant_isolation'
          and p.qual = '(tenant_id = app.current_tenant_id())'
          and p.with_check = '(tenant_id = app.current_tenant_id())')`);
    expect(bad).toEqual([]);
  });

  it("has a unique (tenant_id, id) key for composite foreign keys", async () => {
    const bad = await rows<{ table: string }>(sql`
      select c.relname as table from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'app' and c.relkind = 'r'
        and not exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype in ('u', 'p')
          and (select array_agg(a.attname::text order by a.attname) from unnest(k.conkey) x
               join pg_attribute a on a.attrelid = c.oid and a.attnum = x) = array['id', 'tenant_id'])`);
    expect(bad).toEqual([]);
  });

  it("has no foreign key into app that skips tenant_id", async () => {
    const bad = await rows<{ fk: string }>(sql`
      select k.conname as fk from pg_constraint k
      join pg_class src on src.oid = k.conrelid join pg_namespace sn on sn.oid = src.relnamespace
      join pg_class dst on dst.oid = k.confrelid join pg_namespace dn on dn.oid = dst.relnamespace
      where k.contype = 'f' and sn.nspname = 'app' and dn.nspname = 'app'
        and not exists (select 1 from unnest(k.conkey) x join pg_attribute a
          on a.attrelid = src.oid and a.attnum = x where a.attname = 'tenant_id')`);
    expect(bad).toEqual([]);
  });
});

describe("the service role", () => {
  // The owner bypasses it (migrations only) and is in the group only to add logins to it: it neither
  // inherits the group's rights nor takes them on, so it is not a role a service can act as.
  it("cannot bypass row-level security", async () => {
    const r = await rows<{ rolname: string }>(sql`
      with recursive members(oid) as (
        select oid from pg_roles where rolname = 'tendline_rw'
        union
        select m.member from pg_auth_members m join members on m.roleid = members.oid
        where m.inherit_option or m.set_option
      )
      select r.rolname from pg_roles r join members using (oid) where r.rolsuper or r.rolbypassrls`);
    expect(r).toEqual([]);
  });

  // D-32: the console reaches platform tables as the app role, but only these
  // grants exist, and each table's row-level security needs an operator.
  it("D-32, TEN-06, TEN-10, TEN-11, MKT-07, REL-06, LMS-10 has only the console's and support access's grants on platform tables, each behind row-level security", async () => {
    const r = await rows<{ grant: string }>(sql`
      select table_name || ':' || privilege_type as grant from information_schema.role_table_grants
      where table_schema = 'platform' and grantee = 'tendline_rw' order by 1`);
    expect(r.map((x) => x.grant)).toEqual([
      // LMS-10: Tendline's own courses. A course is retired, never deleted.
      "course_files:DELETE", "course_files:INSERT", "course_files:SELECT", "course_files:UPDATE",
      "course_tenants:DELETE", "course_tenants:INSERT", "course_tenants:SELECT", "course_tenants:UPDATE",
      "courses:INSERT", "courses:SELECT", "courses:UPDATE",
      "job_runs:SELECT",
      // TEN-06: the operator audit log is append-only: read and add, never change.
      "operator_events:INSERT", "operator_events:SELECT",
      "operator_requests:INSERT", "operator_requests:SELECT", "operator_requests:UPDATE",
      "operators:SELECT",
      // REL-06: when the release notes went to an agency; kept as sent.
      "release_note_sends:INSERT", "release_note_sends:SELECT",
      "restore_tests:INSERT", "restore_tests:SELECT",
      "support_tickets:INSERT",
      "tenant_branding:INSERT", "tenant_branding:SELECT",
      "tenant_domains:DELETE", "tenant_domains:INSERT", "tenant_domains:SELECT", "tenant_domains:UPDATE",
      "tenants:INSERT", "tenants:SELECT", "tenants:UPDATE",
      // MKT-07: read and mark answered; a new request comes only through platform.add_walkthrough_request.
      "walkthrough_requests:SELECT", "walkthrough_requests:UPDATE",
    ]);
    const open = await rows<{ table: string }>(sql`
      select c.relname as table from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'platform' and c.relname in ('courses', 'course_tenants', 'course_files', 'tenants', 'tenant_domains', 'tenant_branding', 'operators', 'operator_events', 'operator_requests', 'support_tickets', 'support_sessions', 'job_runs', 'release_note_sends', 'restore_tests', 'walkthrough_requests')
        and not c.relrowsecurity`);
    expect(open).toEqual([]);
  });
});
