// pnpm --filter @tendline/auth add-operator --name="..." --email=... [--role=platform_admin]
//
// TEN-06, D-32: adds a console operator and emails them a "Set your password"
// link to the console. In a cluster, deploy/release/add-operator.sh runs this
// as a Job with the environment's settings. Safe to run again: it resends the
// email and keeps one operator per address.
import { emailFromEnv } from "@tendline/adapter-email";
import type { OperatorRole } from "@tendline/contracts";
import { connect } from "@tendline/db";
import { addOperator, createAuth } from "./index.ts";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? "";
const url = process.env.DATABASE_OWNER_URL ?? "";
const consoleHost = process.env.CONSOLE_HOST ?? "";
const secret = process.env.BETTER_AUTH_SECRET ?? "";
if (!url || !consoleHost || secret.length < 32) {
  process.stderr.write("Set DATABASE_OWNER_URL, CONSOLE_HOST and BETTER_AUTH_SECRET\n");
  process.exit(1);
}

const { db, close } = connect(url, { max: 2 });
const auth = createAuth({
  db,
  email: emailFromEnv(process.env),
  secret,
  allowedHosts: [consoleHost],
  hostOf: (h) => h.get("x-forwarded-host") ?? h.get("host") ?? "",
  trustProxyHeaders: true,
  secureCookies: true,
  consoleHost,
});
try {
  const roles = (arg("role") || "platform_admin").split(",").map((r) => r.trim()) as OperatorRole[];
  await addOperator(auth, db, { name: arg("name"), email: arg("email"), roles, consoleHost });
  // The address is not printed: logs are kept, and it is a person's.
  process.stdout.write(`Operator added; a set-password email went out for ${consoleHost}\n`);
} catch (e) {
  process.stderr.write(`${(e as Error).message}\n`);
  process.exitCode = 1;
} finally {
  await close();
}
