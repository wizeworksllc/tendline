// One command to get a fresh laptop ready for `pnpm dev`:
// local services up, .env in place, database migrated, tenants loaded, and
// synthetic staff, clients and authorizations seeded. Safe to run again: each
// step skips what is already done. `pnpm dev:reset` (--reset) empties the
// local database first, so everything is made again from scratch.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  process.stdout.write("Created .env from .env.example\n");
}
run("docker compose -f deploy/compose/compose.yaml up -d --wait");
// init.sql runs only on an empty data folder, so a database made before the
// owner got BYPASSRLS (as it has on Azure) is given it here.
run('docker compose -f deploy/compose/compose.yaml exec -T postgres psql -U postgres -qc "ALTER ROLE tendline_owner BYPASSRLS"');
if (process.argv.includes("--reset")) run("pnpm --filter @tendline/db reset-dev");
run("pnpm --filter @tendline/db migrate");
run("pnpm --filter @tendline/db import-tenants --local");
run("pnpm --filter @tendline/db seed-dev");
run("pnpm --filter @tendline/auth dev-logins");
process.stdout.write("\nReady. Run pnpm dev, then open http://app.tk.localhost:3000\n");
