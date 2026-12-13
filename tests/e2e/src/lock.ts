// PLAT-01 app lock: the consultant app asks a new phone for a lock code, and
// locks after 5 minutes without use. The tests' phone chooses this code once,
// in auth.setup, and keeps it with its saved sign-in. Each test that opens the
// consultant app counts the page load as use, so it opens unlocked.
import type { BrowserContext } from "@playwright/test";

export const LOCK_CODE = "204913";

/** Opens the consultant app unlocked in this context. */
export async function keepUnlocked(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => localStorage.setItem("tendline.lastUse", String(Date.now())));
}
