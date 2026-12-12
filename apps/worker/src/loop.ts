// The worker process (D-31): one pass over every agency every 15 minutes, and
// one at start. A pass that fails is reported and the next one tries again;
// every job is safe to run twice.
import { connect, placementFromEnv, usePlacement } from "@tendline/db";
import { emailFromEnv } from "@tendline/adapter-email";
import { withSpan } from "@tendline/telemetry";
import { runOnce } from "./run.ts";

const PASS_MINUTES = 15;

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { db } = connect(url);
// TEN-09: each agency's data in its own place; dedicated databases from TENANT_DATABASE_URL_<REF>.
usePlacement(db, placementFromEnv(db));
const opts = { email: emailFromEnv(process.env), staffOrigin: process.env.STAFF_APP_ORIGIN ?? "https://{host}", fieldOrigin: process.env.FIELD_APP_ORIGIN ?? "https://{host}", portalOrigin: process.env.PORTAL_ORIGIN ?? "https://{host}" };

async function pass() {
  try {
    // PLAT-11: one trace per pass; a failure marks it and is counted.
    const results = await withSpan("worker pass", () => runOnce(db, opts));
    // Counts and agency slugs only: never a person or a client.
    for (const r of results) process.stdout.write(`worker ${r.slug}: ${r.ran ? `${r.notices} notices, ${r.emails} emails` : "skipped, another worker has it"}\n`);
  } catch (error) {
    // The type only: a failed query's message carries its values, which can be client data.
    process.stderr.write(`worker pass failed: ${error instanceof Error ? error.name : typeof error}\n`);
  }
}

await pass();
setInterval(() => void pass(), PASS_MINUTES * 60_000);
