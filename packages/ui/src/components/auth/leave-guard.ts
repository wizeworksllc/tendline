// PLAT-01, LMS-05: a page with work not saved yet asks before the browser leaves it.
// Automatic logoff never asks: the words must go off the screen by themselves.

let signingOut = false;

/** Automatic logoff has ended the session: the page goes away without a question. */
export function leaveWithoutAsking(): void {
  signingOut = true;
}

/** Asks "Leave site?" when the browser leaves or reloads this page. Returns the way to stop. */
export function askBeforeLeaving(): () => void {
  const ask = (e: BeforeUnloadEvent) => {
    if (!signingOut) e.preventDefault();
  };
  window.addEventListener("beforeunload", ask);
  return () => window.removeEventListener("beforeunload", ask);
}
