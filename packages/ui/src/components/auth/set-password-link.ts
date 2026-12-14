// PLAT-01: the server half of the set-password page's link check. The page asks
// the API whether its token still works before it draws the form. No cookie is
// sent: the answer is about the link, not whoever is signed in on this browser.
import type { SetPasswordLink } from "@tendline/contracts";

/** "unknown" when the API could not answer (down, or too many tries): the page shows the form, and saving says what went wrong. */
export type LinkCheck = SetPasswordLink | { valid: "unknown" };

export async function checkSetPasswordLink({
  api,
  host,
  from,
  token,
}: {
  /** The API's base address, ending in /api/v1. */
  api: string;
  /** The agency address the page was opened on. */
  host: string;
  /** The browser's own address (X-Forwarded-For), so the rate limit counts per person. */
  from: string | null;
  token: string | null | undefined;
}): Promise<LinkCheck> {
  if (!token) return { valid: false };
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-host": host };
  if (from) headers["x-forwarded-for"] = from;
  try {
    const res = await fetch(`${api}/auth/set-password-link`, { method: "POST", headers, body: JSON.stringify({ token }), cache: "no-store" });
    if (!res.ok) return { valid: "unknown" };
    return (await res.json()) as SetPasswordLink;
    // slop-ok: the API being unreachable leaves the form as it was before this check; saving reports the failure.
  } catch {
    return { valid: "unknown" };
  }
}
