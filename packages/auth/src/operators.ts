// TEN-06, D-32: a person who runs the operator console. The console cannot
// add its own operators, so the first one in each environment, and each one
// after, is added here: the account, the operator row, and the same "Set your
// password" email an invited staff member gets, linking to the console. The
// two-step setup asks for a second factor on first sign-in.
import { sql } from "drizzle-orm";
import { OPERATOR_ROLES, type OperatorRole } from "@tendline/contracts";
import type { Db } from "@tendline/db";
import type { Auth } from "./index.ts";

/** Each part stops at its own mark, so a long wrong address is refused at once. */
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export interface NewOperator {
  name: string;
  email: string;
  roles: OperatorRole[];
  /** console.dev.tendline.app: the emailed link goes here. */
  consoleHost: string;
}

export async function addOperator(auth: Auth, db: Db, input: NewOperator): Promise<{ userId: string }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) throw new Error("Give the operator's name");
  if (!EMAIL.test(email)) throw new Error("Give the operator's email address");
  if (input.roles.length === 0 || input.roles.some((r) => !OPERATOR_ROLES.includes(r))) {
    throw new Error(`Roles must be one or more of: ${OPERATOR_ROLES.join(", ")}`);
  }
  if (!input.consoleHost) throw new Error("Give the console's address (CONSOLE_HOST)");

  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findUserByEmail(email);
  const user = found?.user ?? (await ctx.internalAdapter.createUser({ email, name }, { method: "admin" }));
  await db.execute(sql`insert into platform.operators (user_id, name, email, roles)
    values (${user.id}, ${name}, ${email}, ${`{${input.roles.join(",")}}`}::text[])
    on conflict (email) do update set user_id = excluded.user_id, name = excluded.name, roles = excluded.roles, active = true`);

  const origin = `https://${input.consoleHost}`;
  const headers = new Headers({ host: input.consoleHost, "x-forwarded-host": input.consoleHost, origin });
  await auth.api.requestPasswordReset({
    body: { email },
    headers,
    request: new Request(`${origin}/api/v1/auth/request-password-reset`, { method: "POST", headers }),
  });
  return { userId: user.id };
}
