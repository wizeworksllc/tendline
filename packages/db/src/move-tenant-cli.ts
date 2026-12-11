// TEN-09: move an agency's data, or remove the copy a move left behind.
//
//   pnpm --filter @tendline/db move-tenant move <slug> --to <ref|shared>
//   pnpm --filter @tendline/db move-tenant purge <slug> --from <ref|shared>
//
// Needs DATABASE_OWNER_URL (the shared database) and, for each dedicated
// database, TENANT_DATABASE_OWNER_URL_<REF>. The runbook is in
// docs/05-delivery/operations.md, "Move an agency's data".
import { parseArgs } from "node:util";
import { moveTenant, purgeTenantCopy } from "./move-tenant.ts";
import { ownerUrlVariable } from "./placement.ts";

const { positionals, values } = parseArgs({ allowPositionals: true, options: { to: { type: "string" }, from: { type: "string" } } });
const [command, slug] = positionals;
const sharedOwnerUrl = process.env.DATABASE_OWNER_URL;
const place = (v: string | undefined) => (v === "shared" ? null : (v ?? undefined));

function stop(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}
const say = (line: string) => void process.stdout.write(`${line}\n`);

if (!sharedOwnerUrl) stop("DATABASE_OWNER_URL is not set");
if (!slug || (command !== "move" && command !== "purge")) stop("Usage: move-tenant move <slug> --to <ref|shared>  |  move-tenant purge <slug> --from <ref|shared>");
const common = { sharedOwnerUrl, ownerUrlFor: (ref: string) => process.env[ownerUrlVariable(ref)], slug, log: say };

try {
  if (command === "move") {
    const to = place(values.to);
    if (to === undefined) stop("Say where: --to <ref> or --to shared");
    const report = await moveTenant({ ...common, to });
    say(`moved ${report.tables.reduce((n, t) => n + t.rows, 0)} rows in ${report.tables.length} tables`);
  } else {
    const from = place(values.from);
    if (from === undefined) stop("Say which copy: --from <ref> or --from shared");
    const removed = await purgeTenantCopy({ ...common, from });
    say(`removed ${removed.reduce((n, t) => n + t.rows, 0)} rows`);
  }
} catch (e) {
  // A database error's message can quote row values, which can be client
  // data: show its code, table and rule only. The move's own messages name
  // agencies, tables and counts.
  const pg = e as { name?: string; code?: string; table_name?: string; constraint_name?: string; message?: string };
  if (pg.name === "PostgresError") stop(`Database error ${pg.code ?? ""} on ${pg.table_name ?? "?"} ${pg.constraint_name ?? ""}`.trim());
  stop(pg.message ?? "The move failed");
}
