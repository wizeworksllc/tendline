// pnpm --filter @tendline/db seed-dev   (a local database, or tendline_dev)
import { storageFromEnv } from "@tendline/adapter-storage";
import { seedDev } from "./dev-seed/seed.ts";

const url = process.env.DATABASE_OWNER_URL;
const appUrl = process.env.DATABASE_URL;
if (!url || !appUrl) {
  process.stderr.write("Set DATABASE_OWNER_URL and DATABASE_URL\n");
  process.exit(1);
}
// Files go where the API reads them (STORAGE_DRIVER); none when no storage is set.
const storage = process.env.STORAGE_DRIVER ? storageFromEnv(process.env) : null;
for (const line of await seedDev(url, appUrl, { tk: 64, demo: 28 }, storage ? (k, b, t) => storage.put(k, b, t) : undefined)) process.stdout.write(`  ${line}\n`);
