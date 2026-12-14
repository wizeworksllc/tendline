// PLAT-01 app lock: the 6-digit lock code a consultant chooses on their own
// phone. Only a salted PBKDF2 hash is kept, in this browser's localStorage,
// one per person, and it never leaves the phone. Wrong tries are counted there
// too, so reloading the page does not reset them. Nothing here names a client.
import { LOCK_TRIES } from "@tendline/contracts";

const ITERATIONS = 210_000;
const codeKey = (userId: string) => `tendline.lock.${userId}`;
const triesKey = (userId: string) => `tendline.lockTries.${userId}`;

interface Saved {
  salt: string;
  hash: string;
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(code: string, salt: Uint8Array): Promise<string> {
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: ITERATIONS }, raw, 256);
  return b64(new Uint8Array(bits));
}

function read(userId: string): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(codeKey(userId)) ?? "null") as Saved | null;
    return saved?.salt && saved.hash ? saved : null;
    // slop-ok: a damaged or unreadable entry is the same as none: the person chooses a code again.
  } catch {
    return null;
  }
}

/** True when this person has a lock code on this phone. */
export const hasLockCode = (userId: string) => read(userId) !== null;

/** One digit 6 times, or a run up or down (123456, 987654). */
export function tooEasy(code: string): boolean {
  const d = [...code].map(Number);
  const step = (by: number) => d.every((n, i) => i === 0 || n === d[i - 1]! + by);
  return step(0) || step(1) || step(-1);
}

export async function saveLockCode(userId: string, code: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(codeKey(userId), JSON.stringify({ salt: b64(salt), hash: await derive(code, salt) } satisfies Saved));
  localStorage.removeItem(triesKey(userId));
}

/** True when the code is right. A right code clears the wrong tries. */
export async function checkLockCode(userId: string, code: string): Promise<boolean> {
  const saved = read(userId);
  if (!saved) return false;
  const ok = (await derive(code, unb64(saved.salt))) === saved.hash;
  if (ok) localStorage.removeItem(triesKey(userId));
  else localStorage.setItem(triesKey(userId), String(wrongTries(userId) + 1));
  return ok;
}

export function wrongTries(userId: string): number {
  try {
    return Number(localStorage.getItem(triesKey(userId))) || 0;
    // slop-ok: as in read().
  } catch {
    return 0;
  }
}

/** What changing the code came to. `out`: that was the last wrong try, so the person must be signed out. */
export type LockChange = { ok: true } | { ok: false; fault: "wrong"; left: number } | { ok: false; fault: "out" | "tooEasy" | "mismatch" };

/**
 * PLAT-01: change the code from Me. The current code is checked first, through
 * checkLockCode, so a wrong one counts against the same LOCK_TRIES as the lock
 * screen and this can't be used to guess past them.
 */
export async function changeLockCode(userId: string, current: string, next: string, again: string): Promise<LockChange> {
  if (!(await checkLockCode(userId, current))) {
    const left = LOCK_TRIES - wrongTries(userId);
    return left > 0 ? { ok: false, fault: "wrong", left } : { ok: false, fault: "out" };
  }
  if (tooEasy(next)) return { ok: false, fault: "tooEasy" };
  if (next !== again) return { ok: false, fault: "mismatch" };
  await saveLockCode(userId, next);
  return { ok: true };
}

/** After too many wrong tries, or "Forgot your code?": the code goes, and the person signs in and chooses a new one. */
export function forgetLockCode(userId: string): void {
  localStorage.removeItem(codeKey(userId));
  localStorage.removeItem(triesKey(userId));
}
