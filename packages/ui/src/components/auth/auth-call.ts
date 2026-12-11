// The browser's sign-in calls (PLAT-01). They go to the app's own address;
// its /api/v1/auth route passes them to the API (see forward.ts), so the
// session cookie stays on the agency's address.

import { LANG_HEADER } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";

export interface AuthResult<T> {
  ok: boolean;
  /** 0 when the server could not be reached. */
  status: number;
  data: T | null;
}

/** `lang` is the screen's language: an email the call sends (a sign-in code) is written in it (D-39). */
export async function authCall<T = unknown>(path: string, body: unknown, lang?: Lang): Promise<AuthResult<T>> {
  try {
    const res = await fetch(`/api/v1/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(lang ? { [LANG_HEADER]: lang } : {}) },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, data };
    // slop-ok: a dropped connection is a plain message on the form, never a crash.
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/** Only a path on this site may follow sign-in: never another address. */
export function safeNext(next: string | undefined | null, home: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : home;
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Ends the session, then shows sign-in with a "You signed out" note. */
export async function signOut(): Promise<void> {
  await fetch("/api/v1/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
  window.location.assign("/sign-in?out=1");
}
