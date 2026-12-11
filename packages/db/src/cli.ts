// pnpm --filter @tendline/db migrate   (needs DATABASE_OWNER_URL)
//
// In a cluster the migration Job also sets APP_DB_LOGIN and APP_DB_PASSWORD:
// the environment's login is made or updated first (roles.ts), then the
// migrations run. The database is the one DATABASE_OWNER_URL names.
//
// TEN-09: every dedicated database named by TENANT_DATABASE_OWNER_URL_<REF>
// gets the same login and the same migrations, so every agency's database
// always has the schema the release's code expects.
import { migrate } from "./migrate.ts";
import { dedicatedRefs, ownerUrlVariable } from "./placement.ts";
import { ensureAppLogin } from "./roles.ts";

const url = process.env.DATABASE_OWNER_URL;
if (!url) {
  console.error("DATABASE_OWNER_URL is not set");
  process.exit(1);
}
const targets = [{ name: "shared", url }, ...dedicatedRefs(process.env).map((ref) => ({ name: ref, url: process.env[ownerUrlVariable(ref)]! }))];
const login = process.env.APP_DB_LOGIN;
for (const t of targets) {
  const database = decodeURIComponent(new URL(t.url).pathname.slice(1));
  if (login) {
    await ensureAppLogin(t.url, { login, password: process.env.APP_DB_PASSWORD ?? "", database });
    console.log(`login ${login} ready on ${database}`);
  }
  const applied = await migrate(t.url);
  console.log(`${t.name}: ${applied.length ? `applied ${applied.join(", ")}` : "up to date"}`);
}
