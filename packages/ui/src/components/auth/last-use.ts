// PLAT-01 automatic logoff: when this person last used the app in this
// browser. Kept in localStorage so every tab of the app shares one clock: a
// person working in one tab is not signed out by another. It holds a time
// only, nothing about the person.

const KEY = "tendline.lastUse";
/** Use is counted at most this often, so a moving mouse does not write all the time. */
const EVERY_MS = 5_000;
// slop-ok: the browser's own event names, not a list people choose from.
const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;

let mem = 0;

/** The last use, in ms since 1970, or 0 when there is none in this browser. */
export function lastUse(): number {
  return Math.max(mem, stored());
}

/** Counts now as use. Sign-in calls this, so a new sign-in starts with a fresh clock. */
export function markUse(now = Date.now()): void {
  mem = now;
  if (storage()) localStorage.setItem(KEY, String(now));
}

/** Whether this browser lets the page keep anything. Some private windows do not: the clock then lives in memory only. */
function storage(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage !== null;
    // slop-ok: a browser that refuses storage throws on the first touch; that means no storage, never a crash.
  } catch {
    return false;
  }
}

function stored(): number {
  return storage() ? Number(localStorage.getItem(KEY)) || 0 : 0;
}

/** Counts typing, tapping, scrolling and moving the mouse as use while `counts()` is true. Returns the function that stops it. */
export function watchUse(counts: () => boolean, onUse?: (at: number) => void): () => void {
  let last = 0;
  const on = () => {
    const now = Date.now();
    if (now - last < EVERY_MS || !counts()) return;
    last = now;
    markUse(now);
    onUse?.(now);
  };
  for (const e of EVENTS) window.addEventListener(e, on, { passive: true, capture: true });
  return () => {
    for (const e of EVENTS) window.removeEventListener(e, on, { capture: true });
  };
}
