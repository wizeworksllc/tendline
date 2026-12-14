// PLAT-01: the set-password page checks its link before it shows the form, so a
// used, expired or made-up link says so at once instead of after the person
// has typed a new password twice. It reads the reset token Better Auth stored
// and never uses it up: only POST /reset-password does that. A Better Auth
// endpoint, so the same per-address rate limit as every other sign-in call
// applies. The token goes in the body, never the address, so no log holds it.
import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import * as z from "zod";
import type { SetPasswordLink } from "@tendline/contracts";

export const SET_PASSWORD_LINK_PATH = "/set-password-link";

export function setPasswordLink() {
  return {
    id: "tendline-set-password-link",
    endpoints: {
      setPasswordLink: createAuthEndpoint(
        SET_PASSWORD_LINK_PATH,
        { method: "POST", body: z.object({ token: z.string().min(1).max(200) }) },
        async (ctx): Promise<SetPasswordLink> => {
          const found = await ctx.context.internalAdapter.findVerificationValue(`reset-password:${ctx.body.token}`);
          if (!found || new Date(found.expiresAt) < new Date()) return { valid: false };
          const user = await ctx.context.internalAdapter.findUserById(found.value);
          // A link whose person is gone is as dead as a used one: the reset would fail too.
          return user ? { valid: true, email: user.email } : { valid: false };
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
