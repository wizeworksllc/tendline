// pnpm --filter @tendline/db import-tenants [--local | --domain-suffix=<suffix>]
// --local adds app.<slug>.localhost and friends, for local development only.
// --domain-suffix=dev.tendline.app adds app.<slug>.dev.tendline.app and friends,
// for a nonprod cluster (hosting.md). Never on production.
import { fileURLToPath } from "node:url";
import { importTenants } from "./import-tenants.ts";

const url = process.env.DATABASE_OWNER_URL;
if (!url) {
  console.error("DATABASE_OWNER_URL is not set");
  process.exit(1);
}
const tenantsDir = fileURLToPath(new URL("../../../tenants/", import.meta.url));
const domainSuffix = process.argv.find((a) => a.startsWith("--domain-suffix="))?.slice("--domain-suffix=".length);
const slugs = await importTenants({
  ...(domainSuffix ? { domainSuffix } : {}),
  ownerUrl: url,
  tenantsDir,
  withLocalDomains: process.argv.includes("--local"),
  log: (line) => process.stdout.write(`  ${line}
`),
});
process.stdout.write(`imported ${slugs.length} tenant(s)
`);
