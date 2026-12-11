// pnpm --filter @tendline/db migrate   (needs DATABASE_OWNER_URL)
//
// In a cluster the migration Job also sets APP_DB_LOGIN and APP_DB_PASSWORD:
// the environment's login is made or updated first (roles.ts), then the
// migrations run. The database is the one DATABASE_OWNER_URL names.
import { migrate } from "./migrate.ts";
import { ensureAppLogin } from "./roles.ts";

const url = process.env.DATABASE_OWNER_URL;
if (!url) {
  console.error("DATABASE_OWNER_URL is not set");
  process.exit(1);
}
const login = process.env.APP_DB_LOGIN;
if (login) {
  const password = process.env.APP_DB_PASSWORD ?? "";
  const database = decodeURIComponent(new URL(url).pathname.slice(1));
  await ensureAppLogin(url, { login, password, database });
  console.log(`login ${login} ready on ${database}`);
}
const applied = await migrate(url);
console.log(applied.length ? `applied: ${applied.join(", ")}` : "up to date");
