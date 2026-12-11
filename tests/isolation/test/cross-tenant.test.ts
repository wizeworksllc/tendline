// TEN-01 / R-14: no tenant can read or change another tenant's rows, for every
// tenant-owned table, through the same role and pool the services use.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { tenants, withTenant } from "@tendline/db";
import { createTestDatabase, failureOf, type TestDatabase } from "@tendline/db/testing";
import { fixtures } from "./fixtures.ts";

let t: TestDatabase;
let A: string;
let B: string;
const rowsOf: Record<string, { a: string; b: string }> = {};

beforeAll(async () => {
  t = await createTestDatabase();
  const made = await t.owner.db
    .insert(tenants)
    .values([
      { slug: "agency-a", name: "Agency A", status: "active" },
      { slug: "agency-b", name: "Agency B", status: "active" },
    ])
    .returning();
  A = made[0]!.id;
  B = made[1]!.id;
  for (const [table, make] of Object.entries(fixtures)) {
    rowsOf[table] = {
      a: await withTenant(t.app.db, { tenantId: A }, (tx) => make(tx)),
      b: await withTenant(t.app.db, { tenantId: B }, (tx) => make(tx)),
    };
  }
});
afterAll(async () => { await t?.drop(); });

/** Runs a write expecting it to change nothing: either 0 rows or refused. */
async function changesNothing(tenantId: string, q: ReturnType<typeof sql>): Promise<void> {
  const run = withTenant(t.app.db, { tenantId }, (tx) => tx.execute(q));
  const outcome = await run.then(
    (res) => (res as unknown as { count: number }).count,
    () => null,
  );
  if (outcome === null) expect(await failureOf(run)).toMatch(/permission denied|row-level security|append-only/);
  else expect(outcome).toBe(0);
}

it("every table in schema app has a fixture", async () => {
  const r = (await t.owner.db.execute(
    sql`select tablename from pg_tables where schemaname = 'app' order by 1`,
  )) as unknown as { tablename: string }[];
  expect(r.map((x) => x.tablename)).toEqual(Object.keys(fixtures).sort());
});

describe.each(Object.keys(fixtures))("app.%s", (table) => {
  const ident = sql.raw(`app.${table}`);

  it("tenant A sees only its own rows", async () => {
    const seen = (await withTenant(t.app.db, { tenantId: A }, (tx) =>
      tx.execute(sql`select id, tenant_id from ${ident}`),
    )) as unknown as { id: string; tenant_id: string }[];
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((r) => r.tenant_id === A)).toBe(true);
    expect(seen.map((r) => r.id)).not.toContain(rowsOf[table]!.b);
  });

  it("tenant A cannot read B's row by id", async () => {
    const seen = (await withTenant(t.app.db, { tenantId: A }, (tx) =>
      tx.execute(sql`select id from ${ident} where id = ${rowsOf[table]!.b}`),
    )) as unknown as unknown[];
    expect(seen).toEqual([]);
  });

  it("tenant A cannot insert a row into B", async () => {
    expect(await failureOf(withTenant(t.app.db, { tenantId: A }, (tx) => fixtures[table]!(tx, B)))).toMatch(
      /row-level security/,
    );
  });

  it("tenant A cannot update or delete B's row", async () => {
    await changesNothing(A, sql`update ${ident} set tenant_id = tenant_id where id = ${rowsOf[table]!.b}`);
    await changesNothing(A, sql`delete from ${ident} where id = ${rowsOf[table]!.b}`);
  });

  it("tenant A cannot move its own row into B", async () => {
    const move = withTenant(t.app.db, { tenantId: A }, (tx) =>
      tx.execute(sql`update ${ident} set tenant_id = ${B} where id = ${rowsOf[table]!.a}`),
    );
    expect(await failureOf(move)).toMatch(/permission denied|row-level security|append-only/);
  });

  it("with no tenant set, nothing is visible", async () => {
    const seen = (await t.app.db.execute(sql`select id from ${ident}`)) as unknown as unknown[];
    expect(seen).toEqual([]);
  });
});
