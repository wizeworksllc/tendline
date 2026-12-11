// Test helpers: a fresh, migrated database per test file. Synthetic data only.
import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { migrate } from "./migrate.ts";
import { connect, type Connection } from "./client.ts";

const ADMIN_URL = process.env.TEST_ADMIN_URL ?? "postgres://postgres:postgres@localhost:5432/postgres";
const OWNER = { user: "tendline_owner", password: process.env.TEST_OWNER_PASSWORD ?? "tendline_owner" };
const APP = { user: "tendline_app", password: process.env.TEST_APP_PASSWORD ?? "tendline_app" };

function urlFor(role: { user: string; password: string }, database: string): string {
  const u = new URL(ADMIN_URL);
  u.username = role.user;
  u.password = role.password;
  u.pathname = `/${database}`;
  return u.toString();
}

export interface TestDatabase {
  name: string;
  /** Connected as the owner: for seeding platform rows and fixtures only. */
  owner: Connection;
  /** Connected as the app role, exactly as services connect. */
  app: Connection;
  /** The app role's URL, for tests that need their own pool. */
  appUrl: string;
  /** The owner's URL, for tools that open their own connections (migrations, moves). */
  ownerUrl: string;
  drop: () => Promise<void>;
}

export async function createTestDatabase(): Promise<TestDatabase> {
  const name = `tendline_test_${randomBytes(4).toString("hex")}`;
  const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
  try {
    await admin.unsafe(`create database ${name} owner tendline_owner`);
  } finally {
    await admin.end({ timeout: 5 });
  }
  const ownerUrl = urlFor(OWNER, name);
  await migrate(ownerUrl);
  const owner = connect(ownerUrl, { max: 2 });
  const appUrl = urlFor(APP, name);
  const app = connect(appUrl, { max: 4 });
  return {
    name,
    owner,
    app,
    appUrl,
    ownerUrl,
    drop: async () => {
      await app.close();
      await owner.close();
      const a = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
      try {
        await a.unsafe(`drop database if exists ${name} with (force)`);
      } finally {
        await a.end({ timeout: 5 });
      }
    },
  };
}

/**
 * Awaits a promise that must fail and returns the database's own message.
 * Drizzle wraps driver errors as "Failed query: ..." with the reason in
 * `cause`, so matching `message` alone hides why it failed.
 */
export async function failureOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    return [err.message, err.cause?.message].filter(Boolean).join(" | ");
  }
  throw new Error("expected the operation to fail, but it succeeded");
}
