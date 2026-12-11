// pnpm --filter @tendline/auth dev-code <email>   (local development only)
//
// Prints the authenticator code a dev staff member's phone would show right
// now, so a developer can test two-step sign-in without a phone.
import { createHmac } from "node:crypto";
import { symmetricDecrypt } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { connect } from "@tendline/db";

const url = process.env.DATABASE_OWNER_URL ?? "";
const email = (process.argv[2] ?? "").trim().toLowerCase();
if (process.env.NODE_ENV === "production" || !/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  process.stderr.write("dev-code runs only against the local database\n");
  process.exit(1);
}
if (!email) {
  process.stderr.write("Usage: pnpm --filter @tendline/auth dev-code <email>\n");
  process.exit(1);
}

const { db, close } = connect(url, { max: 1 });
const [row] = await db.execute<{ secret: string }>(
  sql`select t.secret from auth.two_factor t join auth."user" u on u.id = t.user_id where u.email = ${email}`,
);
await close();
if (!row) {
  process.stderr.write(`${email} has not turned on two-step sign-in\n`);
  process.exit(1);
}

const secret = await symmetricDecrypt({ key: process.env.BETTER_AUTH_SECRET ?? "", data: row.secret });
// Better Auth keeps the raw secret; the app gets it base32-encoded in the otpauth address.
const key = Buffer.from(secret);
const step = Buffer.alloc(8);
step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
const hash = createHmac("sha1", key).update(step).digest();
const at = hash[19]! & 15;
const code = String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
process.stdout.write(`${code}  (good for ${30 - (Math.floor(Date.now() / 1000) % 30)} more seconds)\n`);
