// The environment's database login (TEN-01, REL-10). Run by the migration Job
// as the server admin (tendline_owner), before the migrations, every release.
// Safe to run again: it also resets the password to the vault's value.
//
// Logins are shared by the whole server, and nonprod's server holds both
// tendline_dev and tendline_staging. So each environment has its own login,
// and no login but its own may open its database: CONNECT is taken from
// PUBLIC. The group tendline_rw carries the table grants and never logs in.
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import postgres from "postgres";

const NAME = /^[a-z_][a-z0-9_]{0,62}$/;

/**
 * A SCRAM-SHA-256 verifier for the password, the form Postgres stores. Sent
 * instead of the password, so the password itself never reaches the server
 * or its logs.
 */
export function scramVerifier(password: string, salt = randomBytes(16), iterations = 4096): string {
  const salted = pbkdf2Sync(password.normalize("NFKC"), salt, iterations, 32, "sha256");
  const clientKey = createHmac("sha256", salted).update("Client Key").digest();
  const storedKey = createHash("sha256").update(clientKey).digest();
  const serverKey = createHmac("sha256", salted).update("Server Key").digest();
  return `SCRAM-SHA-256$${iterations}:${salt.toString("base64")}$${storedKey.toString("base64")}:${serverKey.toString("base64")}`;
}

export interface AppLogin {
  /** tendline_app_dev, tendline_app_staging, tendline_app_prod. */
  login: string;
  password: string;
  /** The environment's database: tendline_dev and so on. */
  database: string;
}

export async function ensureAppLogin(ownerUrl: string, o: AppLogin): Promise<void> {
  if (!NAME.test(o.login)) throw new Error(`Not a login name: ${o.login}`);
  if (!NAME.test(o.database)) throw new Error(`Not a database name: ${o.database}`);
  if (o.password.length < 16) throw new Error("The app login's password must be at least 16 characters");
  const sql = postgres(ownerUrl, { max: 1, onnotice: () => {} });
  const login = sql(o.login);
  const database = sql(o.database);
  try {
    // Both releases (dev and staging) may run at once on one server.
    await sql`select pg_advisory_lock(hashtext('tendline.roles'))`;
    const [group] = await sql`select 1 from pg_roles where rolname = 'tendline_rw'`;
    if (!group) await sql`create role tendline_rw nologin nosuperuser nobypassrls`;
    const [exists] = await sql`select 1 from pg_roles where rolname = ${o.login}`;
    if (!exists) await sql`create role ${login} login nosuperuser nobypassrls in role tendline_rw`;
    // A verifier is a fixed format (base64 and $ : signs), safe as a literal.
    await sql.unsafe(`alter role "${o.login}" with login password '${scramVerifier(o.password)}'`);
    // The admin is not a superuser, so it cannot restate these; it checks them.
    const [r] = await sql`select rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname = ${o.login}`;
    if (r!.rolsuper || r!.rolbypassrls || r!.rolcreatedb || r!.rolcreaterole) {
      throw new Error(`${o.login} may skip row-level security or make roles or databases; fix it by hand before any release`);
    }
    await sql`grant tendline_rw to ${login}`;
    await sql`revoke connect, temporary on database ${database} from public`;
    await sql`grant connect on database ${database} to ${login}`;
  } finally {
    await sql`select pg_advisory_unlock(hashtext('tendline.roles'))`.catch(() => {});
    await sql.end({ timeout: 5 });
  }
}
