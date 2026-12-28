// PLAT-03 (D-165): every API test is also a test of the audit log. While a test
// runs, each request it makes is watched: one that changes something, or that
// answers with an individual's data, must leave a row in the agency's audit log
// (or the operator log). One that does not fails its test file, unless
// audit-exempt.ts names it with the reason. Runs before every file (vitest.config.ts).
import { afterAll, expect, vi } from "vitest";
import { auditExempt } from "./audit-exempt.ts";

interface Seen {
  audited: boolean;
  wrote: boolean;
}

const guard = await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  return { now: new AsyncLocalStorage<Seen>(), missed: new Set<string>() };
});

vi.mock("@tendline/db", async (original) => {
  const real = await original<typeof import("@tendline/db")>();
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const logs: unknown[] = [real.auditEvents, real.operatorEvents];
  const note = (log: boolean) => {
    const seen = guard.now.getStore();
    if (!seen) return;
    if (log) seen.audited = true;
    else seen.wrote = true;
  };
  type Tx = Parameters<Parameters<typeof real.withTenant>[2]>[0];
  const watch = (tx: Tx): Tx =>
    new Proxy(tx, {
      get(target, key) {
        const value: unknown = Reflect.get(target, key, target);
        if (typeof value !== "function") return value;
        const call = value.bind(target) as (...args: unknown[]) => unknown;
        if (key === "insert" || key === "update" || key === "delete") {
          return (table: unknown) => {
            note(logs.includes(table));
            return call(table);
          };
        }
        if (key === "execute") {
          return (query: Parameters<Tx["execute"]>[0]) => {
            const text = typeof query === "string" ? query : dialect.sqlToQuery(query.getSQL()).sql;
            if (/insert\s+into\s+"?(app|platform)"?\."?(audit_events|operator_events)/i.test(text)) note(true);
            else if (/^\s*(insert\s+into|update|delete\s+from)\s/i.test(text)) note(false);
            return call(query);
          };
        }
        if (key === "transaction") return (fn: (inner: Tx) => unknown, ...rest: unknown[]) => call((inner: Tx) => fn(watch(inner)), ...rest);
        return call;
      },
    });
  return {
    ...real,
    withTenant: ((db, ctx, fn) => real.withTenant(db, ctx, (tx) => fn(watch(tx)))) as typeof real.withTenant,
    withOperator: ((db, id, fn) => real.withOperator(db, id, (tx) => fn(watch(tx)))) as typeof real.withOperator,
  };
});

/** Whether an answer holds a person's data: an individual's id or name, however deep. */
const namesClient = (v: unknown): boolean => {
  if (Array.isArray(v)) return v.some(namesClient);
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  if (typeof o.clientId === "string" || (typeof o.client === "object" && o.client !== null) || (typeof o.firstName === "string" && typeof o.lastName === "string")) return true;
  return Object.values(o).some(namesClient);
};

vi.mock("../src/app.ts", async (original) => {
  const real = await original<typeof import("../src/app.ts")>();
  const createApp: typeof real.createApp = (...args) => {
    const app = real.createApp(...args);
    const send = app.request;
    app.request = async (input, init, ...rest) => {
      const seen: Seen = { audited: false, wrote: false };
      const res = await guard.now.run(seen, () => send(input, init, ...rest));
      if (!res.ok || seen.audited) return res;
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      const url = input instanceof Request ? input.url : String(input);
      const path = new URL(url, "http://x").pathname.replace("/api/v1", "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ":id");
      const json = res.headers.get("content-type")?.includes("json");
      // A change that answers with the record was opened, and logged, before it. A search reads, though it is a POST.
      const reads = method === "GET" || path.endsWith("/search");
      const shown = reads && json && namesClient(await res.clone().json().catch(() => null));
      if ((seen.wrote || shown) && !auditExempt(method, path)) guard.missed.add(`${method} ${path}${seen.wrote ? " changed something" : " showed an individual"}`);
      return res;
    };
    return app;
  };
  return { ...real, createApp };
});

afterAll(() => {
  expect([...guard.missed], "These requests left no audit row (PLAT-03). Write one in the same transaction, or give the reason in test/audit-exempt.ts").toEqual([]);
});
