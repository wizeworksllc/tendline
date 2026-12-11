// pnpm --filter @tendline/db reset-dev   (local development only)
// Drops every Tendline table in the local database. dev:reset then migrates,
// imports the tenants and seeds synthetic data again.
import postgres from "postgres";

const url = process.env.DATABASE_OWNER_URL;
if (!url || !/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) || process.env.NODE_ENV === "production") {
  process.stderr.write("reset-dev runs only against a local database (DATABASE_OWNER_URL on localhost)\n");
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });
await sql`drop schema if exists app cascade`;
await sql`drop schema if exists platform cascade`;
await sql`drop table if exists public.schema_migrations`;
await sql.end();
process.stdout.write("local database emptied\n");
