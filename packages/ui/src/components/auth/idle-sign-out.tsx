"use client";
// PLAT-01 automatic logoff (hipaa-compliance.md): the office app, the family
// portal and the console sign a person out after a time without use. A minute
// before, a dialog asks "Are you still there?" with a countdown. While the
// person works, the browser tells the server they are still here, at most once
// every 30 seconds, and once more after the last use, because the server ends
// a session idle past its limit on its own as well (a laptop that slept, a
// closed tab). This tab signs out 10 seconds before the server would, so the
// server never ends a session the person believes is open. While a video uploads in
// this tab (LMS-06), the dialog says that signing out stops it.
import { PageNote } from "../page-note/page-note";
import { useEffect, useRef, useState } from "react";
import { AlertContent, AlertDescription, AlertTitle, AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle, Button } from "@wizeworks/silicaui-react";
import { IDLE_HEADER, IDLE_OUT, SIGNED_OUT_IDLE } from "@tendline/contracts";
import { authWords, type Lang } from "@tendline/i18n";
import { lastUse, markUse, watchUse } from "./last-use";
import { leaveWithoutAsking } from "./leave-guard";
import { useUploading } from "./uploading";
import { Upload } from "../../icons";

const WARN_MS = 60_000;
/** The browser tells the server at most this often, and once more after the last use. */
const PING_MS = 30_000;
/** The server counts use to within 5 seconds; this tab signs out this much before it would. */
const MARGIN_MS = 10_000;

const SIGN_OUT_AT = "/api/v1/auth/sign-out";
const SIGN_IN = "/sign-in";

/**
 * Ends the session at `at` and shows the page `to` that says why. Sign-in
 * also gets the page to come back to.
 */
async function signOutIdle(note: string | null, at: string, to: string): Promise<void> {
  await fetch(at, { method: "POST", headers: { "content-type": "application/json", ...(note === IDLE_OUT ? { [IDLE_HEADER]: "1" } : {}) }, body: "{}" }).catch(() => null);
  const here = location.pathname + location.search;
  const q = new URLSearchParams();
  if (note) q.set("out", note);
  if (to === SIGN_IN && here !== "/") q.set("next", here);
  leaveWithoutAsking();
  location.assign(`${to}${q.size ? `?${q}` : ""}`);
}

/**
 * Renders the warning dialog, or nothing. `minutes` is the server's limit;
 * `stillHere` is this app's own route that passes the "still here" call to
 * the API. Support access ends at its own route (`leaveAt`) and shows its own
 * page (`leaveTo`) in place of sign-in. Put it only on pages for someone signed in.
 */
export function IdleSignOut({
  minutes,
  lang,
  stillHere,
  leaveAt = SIGN_OUT_AT,
  leaveTo = SIGN_IN,
}: {
  minutes: number;
  lang: Lang;
  stillHere: string;
  leaveAt?: string;
  leaveTo?: string;
}) {
  const t = authWords(lang);
  const uploading = useUploading();
  const [left, setLeft] = useState<number | null>(null);
  const warning = useRef(false);
  const stay = useRef<HTMLButtonElement>(null);
  const ping = useRef<(force?: boolean) => void>(() => undefined);

  useEffect(() => {
    const limit = minutes * 60_000 - MARGIN_MS;
    let pinged = 0;
    let later: ReturnType<typeof setTimeout> | null = null;
    let leaving = false;
    const out = (note: string | null) => {
      if (leaving) return;
      leaving = true;
      void signOutIdle(note, leaveAt, leaveTo);
    };
    ping.current = (force = false) => {
      const now = Date.now();
      if (!force && now - pinged < PING_MS) {
        // Used again inside the window: tell the server once the window ends, so it knows the last use too.
        later ??= setTimeout(() => {
          later = null;
          ping.current(true);
        }, PING_MS - (now - pinged));
        return;
      }
      if (later) clearTimeout(later);
      later = null;
      pinged = now;
      void fetch(stillHere, { method: "POST" })
        .then(async (res) => {
          if (res.status !== 401) return;
          const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
          out(body?.error?.code === SIGNED_OUT_IDLE ? IDLE_OUT : null);
        })
        // slop-ok: no connection is not a sign-out. The server decides when it can be reached.
        .catch(() => null);
    };
    // Loading the page was a request: the server counted it.
    markUse();
    pinged = Date.now();
    const stop = watchUse(() => !warning.current, () => ping.current());
    const tick = () => {
      const idle = Date.now() - lastUse();
      if (idle >= limit) return out(IDLE_OUT);
      if (idle >= limit - WARN_MS) {
        warning.current = true;
        setLeft(Math.ceil((limit - idle) / 1000));
      } else if (warning.current) {
        // Used in another tab.
        warning.current = false;
        setLeft(null);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop();
      clearInterval(timer);
      if (later) clearTimeout(later);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [minutes, stillHere, leaveAt, leaveTo]);

  const keep = () => {
    markUse();
    warning.current = false;
    setLeft(null);
    ping.current(true);
  };

  return (
    <AlertDialog open={left !== null} onOpenChange={(open) => !open && keep()}>
      <AlertDialogContent initialFocus={stay} className="w-full max-w-[460px]" data-idle-warning="">
        <AlertDialogTitle>{t.idleTitle}</AlertDialogTitle>
        <AlertDialogDescription className="mt-3">
          {t.idleBody(left ?? 60)}
        </AlertDialogDescription>
        {uploading !== null && (
          <PageNote color="warning" className="mt-4" icon={<Upload aria-hidden />}>
            <AlertContent>
              <AlertTitle>{t.idleUploading(uploading)}</AlertTitle>
              <AlertDescription>{t.idleUploadingText}</AlertDescription>
            </AlertContent>
          </PageNote>
        )}
        <AlertDialogFooter className="mt-5 flex-wrap">
          <Button onClick={() => void signOutIdle("1", leaveAt, leaveTo)}>{t.signOut}</Button>
          <Button ref={stay} color="primary" onClick={keep}>
            {t.stayIn}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
