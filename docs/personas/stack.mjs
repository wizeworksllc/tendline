// Persona testing: a stack of its own, so a run never touches the shared dev
// servers on 3000 to 3005 and 4000. Same Postgres, MinIO and Mailpit
// (pnpm stack:up); its own database, tendline_persona, and its own ports.
//
//   node docs/personas/stack.mjs setup   # once: migrate, load tenants, seed, logins
//   node docs/personas/stack.mjs start   # API, worker and the six apps, logs in .persona-logs/
//   node docs/personas/stack.mjs stop    # stops what start started
//   node docs/personas/stack.mjs migrate # a new migration mid-run: migrate only, nobody's password changes
//   node docs/personas/stack.mjs reset   # stop first: drops tendline_persona, makes it again, then setup
//
// Synthetic data only. Create the database first, as the Postgres superuser:
//   create database tendline_persona owner tendline_owner;
import process from "node:process";
import { spawn, execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const logs = resolve(root, ".persona-logs");
const pidFile = resolve(logs, "pids.json");

export const PORTS = { api: 4180, internal: 4181, staff: 3180, field: 3181, site: 3182, portal: 3183, console: 3184, www: 3185 };

const env = {
  ...process.env,
  DATABASE_URL: "postgresql://tendline_app:tendline_app@localhost:5432/tendline_persona",
  DATABASE_OWNER_URL: "postgresql://tendline_owner:tendline_owner@localhost:5432/tendline_persona",
  API_PORT: String(PORTS.api),
  INTERNAL_PORT: String(PORTS.internal),
  TENDLINE_API_URL: `http://127.0.0.1:${PORTS.api}/api/v1`,
  STAFF_APP_ORIGIN: `http://{host}:${PORTS.staff}`,
  FIELD_APP_ORIGIN: `http://{host}:${PORTS.field}`,
  SITE_ORIGIN: `http://{host}:${PORTS.site}`,
  PORTAL_ORIGIN: `http://{host}:${PORTS.portal}`,
  // The agency website's sign-in links (apps/site/lib/links.ts).
  STAFF_DEV_PORT: String(PORTS.staff),
  PORTAL_DEV_PORT: String(PORTS.portal),
  // The paid add-ons (P09) need a provider each: the test ones, never a real vendor on a laptop.
  MODEL_DRIVER: "test",
  PAYROLL_DRIVER: "test",
  TELEPHONY_DRIVER: "test",
  CALENDAR_DRIVER: "test",
  TELEPHONY_TEST_KEY: "local-test-key",
  // A custom domain's DNS check (P10) needs the address it must point at, as dev and staging set it.
  EDGE_HOST: "edge.dev.tendline.app",
};

const apps = [
  ["api", "apps/api", ["node", "--env-file-if-exists=../../.env", "--watch", "src/server.ts"]],
  ["worker", "apps/worker", ["node", "--env-file-if-exists=../../.env", "--watch", "src/main.ts"]],
  ...["staff", "field", "site", "portal", "console", "www"].map((a) => [
    a,
    `apps/${a}`,
    ["node", "scripts/copy-brand.mjs", "&&", "pnpm", "exec", "next", "dev", "--port", String(PORTS[a]), "--hostname", "127.0.0.1"],
  ]),
];

const cmd = process.argv[2];
// start and stop take app names to act on only those: `stop api worker` then `start api worker`.
const only = process.argv.slice(3);
const picked = (name) => only.length === 0 || only.includes(name);
if (cmd === "reset") {
  // Only this database, in the local Postgres container: a new run starts from nothing.
  const psql = (q) => execSync(`docker exec tendline-postgres-1 psql -U postgres -c "${q}"`, { stdio: "inherit" });
  psql("drop database if exists tendline_persona with (force)");
  psql("create database tendline_persona owner tendline_owner");
}
if (cmd === "migrate") {
  // dev-logins (in setup) gives every staff member the dev password, the people a run made included.
  execSync("pnpm --filter @tendline/db migrate", { stdio: "inherit", cwd: root, env });
} else if (cmd === "setup" || cmd === "reset") {
  const run = (c) => execSync(c, { stdio: "inherit", cwd: root, env });
  run("pnpm --filter @tendline/db migrate");
  run("pnpm --filter @tendline/db import-tenants --local");
  run("pnpm --filter @tendline/db seed-dev");
  run("pnpm --filter @tendline/auth dev-logins");
} else if (cmd === "start") {
  mkdirSync(logs, { recursive: true });
  const pids = existsSync(pidFile) ? JSON.parse(readFileSync(pidFile, "utf8")) : {};
  for (const [name, cwd, argv] of apps.filter(([n]) => picked(n))) {
    const log = resolve(logs, `${name}.log`);
    // The shell writes the log: a file handle passed to a detached child stays empty on Windows.
    const child = spawn(`(${argv.join(" ")}) > "${log}" 2>&1`, { cwd: resolve(root, cwd), env, shell: true, detached: true, stdio: "ignore", windowsHide: true });
    child.unref();
    pids[name] = child.pid;
    process.stdout.write(`${name} started (pid ${child.pid})\n`);
  }
  writeFileSync(pidFile, JSON.stringify(pids, null, 2));
} else if (cmd === "stop") {
  if (!existsSync(pidFile)) process.exit(0);
  const pids = JSON.parse(readFileSync(pidFile, "utf8"));
  for (const [name, pid] of Object.entries(pids).filter(([n]) => picked(n))) {
    delete pids[name];
    try {
      execSync(process.platform === "win32" ? `taskkill /pid ${pid} /t /f` : `kill -- -${pid}`, { stdio: "ignore" });
      process.stdout.write(`${name} stopped\n`);
    } catch {
      process.stdout.write(`${name} was not running\n`);
    }
  }
  if (Object.keys(pids).length) writeFileSync(pidFile, JSON.stringify(pids, null, 2));
  else rmSync(pidFile);
} else {
  process.stdout.write("node docs/personas/stack.mjs setup | migrate | start [app ...] | stop [app ...] | reset\n");
}
