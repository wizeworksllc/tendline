// PLAT-01 app lock: runs in <head> before the page draws, so a phone that was
// put down past the lock time never shows the last screen, even for a moment.
// It marks <html data-locked>; the app's CSS hides the page under it, and the
// AppLock component takes over once it loads. A browser that refuses storage
// is locked too: with no clock, nothing proves the phone was in use.

/** The inline script for <head>. `minutes` is the lock time. */
export function lockScript(minutes: number): string {
  return `(function(){try{var u=+localStorage.getItem("tendline.lastUse")||0;if(Date.now()-u>=${Math.round(minutes * 60_000)})document.documentElement.setAttribute("data-locked","")}catch(e){document.documentElement.setAttribute("data-locked","")}})()`;
}
