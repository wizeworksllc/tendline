// PLAT-03: which Better Auth calls are a failed sign-in or a sign-out, and whose
// account they were about. recordAccess and recordOperatorAccess keep the rows.
import { eq } from "drizzle-orm";
import { createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { authSchema, type Db } from "@tendline/db";

const WITH_ADDRESS = ["/sign-in/email", "/sign-in/email-otp"]; // slop-ok: Better Auth's own paths, not a list anyone sees
const SECOND_STEP = ["/two-factor/verify-totp", "/two-factor/verify-otp", "/two-factor/verify-backup-code"]; // slop-ok: Better Auth's own paths, not a list anyone sees

type Told = (headers: Headers | undefined, what: "sign_in_failed" | "sign_out", userId: string | null) => Promise<void>;

export function accessHooks(db: Db, tell: Told) {
  return {
    // Before: afterwards the session is gone, and with it whose it was.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-out") return;
      const session = await getSessionFromCtx(ctx);
      if (session) await tell(ctx.headers ?? ctx.request?.headers, "sign_out", session.user.id);
    }),
    after: createAuthMiddleware(async (ctx) => {
      const refused = ctx.context.returned;
      // A fault of ours, or too many tries, is not a wrong password.
      if (!isAPIError(refused) || refused.statusCode >= 500 || refused.statusCode === 429) return;
      const headers = ctx.headers ?? ctx.request?.headers;
      if (WITH_ADDRESS.includes(ctx.path)) {
        const email: unknown = (ctx.body as { email?: unknown } | undefined)?.email;
        const [user] =
          typeof email === "string" ? await db.select({ id: authSchema.user.id }).from(authSchema.user).where(eq(authSchema.user.email, email.trim().toLowerCase())) : [];
        return tell(headers, "sign_in_failed", user?.id ?? null);
      }
      if (SECOND_STEP.includes(ctx.path)) {
        // Someone signed in is setting two-step up, not signing in.
        if (await getSessionFromCtx(ctx)) return;
        const token = await ctx.getSignedCookie(ctx.context.createAuthCookie("two_factor").name, ctx.context.secret);
        const step = token ? await ctx.context.internalAdapter.findVerificationValue(token) : null;
        return tell(headers, "sign_in_failed", step?.value ?? null);
      }
    }),
  };
}
