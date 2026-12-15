"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle, Button, EmptyState, useToast } from "@wizeworks/silicaui-react";
import { appUpdatedWords, type Lang } from "@tendline/i18n";
import { CircleAlert, RefreshCw } from "../../icons";
import { RELEASE_PATH } from "./release";

/**
 * REL-02 PLAT-08: a release reached the server while this page was open, and
 * the page asked for something the new version no longer has: a server action
 * (Next's UnrecognizedActionError) or a script file (a chunk load error). Only a
 * full reload fixes it. Each app builds with NEXT_DEPLOYMENT_ID, so a page move
 * after a release reloads on its own; this covers a button pressed on the old page.
 * Next 16 answers an old page's server action with 409 and the
 * x-nextjs-action-not-found header (UnrecognizedActionError); without the header
 * (a proxy dropped it) the call fails with the body "Server Action unavailable.".
 */
export function isAppUpdated(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  const text = typeof message === "string" ? message : "";
  if (name === "UnrecognizedActionError" || name === "ChunkLoadError") return true;
  return /Server Action "[^"]*" was not found on the server/.test(text) || /^Server Action unavailable\.?$/.test(text.trim()) || /Loading (CSS )?chunk [^ ]+ failed/i.test(text);
}

const UPDATED = "tendline:app-updated";
const KEPT = "tendline:kept:";

/** Words typed on this page, kept through a reload (this tab only), by a name the form picks. */
export function keepDraft(name: string, value: string): void {
  try {
    if (value.trim()) sessionStorage.setItem(`${KEPT}${location.pathname}:${name}`, value);
  } catch (e) {
    // Storage turned off or full (a DOMException): the words are lost, as before.
    if (!(e instanceof DOMException)) throw e;
  }
}

/** The words kept for this page and name before a reload, once: reading them forgets them. */
export function takeDraft(name: string): string | null {
  try {
    const key = `${KEPT}${location.pathname}:${name}`;
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return value;
  } catch (e) {
    // Storage turned off (a DOMException): nothing was kept.
    if (!(e instanceof DOMException)) throw e;
    return null;
  }
}

/**
 * In a server action's catch (page review P07): true when the error means a release
 * reached the server, after it keeps the typed words and opens "The app was updated"
 * (AppUpdatedDialog, in every app's layout). False for any other error, which the
 * caller handles as before. Never "Try again" here: pressing again fails the same way.
 */
export function guardAppUpdated(error: unknown, keep?: Record<string, string>): boolean {
  if (!isAppUpdated(error)) return false;
  if (typeof window !== "undefined") {
    for (const [name, value] of Object.entries(keep ?? {})) keepDraft(name, value);
    window.dispatchEvent(new Event(UPDATED));
  }
  return true;
}

/** A form action for useActionState that opens "The app was updated" after a release, keeping the form as it is. */
export function guardAction<S, R extends unknown[]>(action: (state: S, ...rest: R) => Promise<S>): (state: S, ...rest: R) => Promise<S> {
  return async (state, ...rest) => {
    try {
      return await action(state, ...rest);
    } catch (e) {
      if (guardAppUpdated(e)) return state;
      throw e;
    }
  };
}

/**
 * Every app's layout holds one: after guardAppUpdated, "The app was updated. Reload
 * to go on." over the page, with one Reload button. It does not close any other way:
 * the page cannot send anything until it reloads.
 */
export function AppUpdatedDialog({ keepsOutbox }: { keepsOutbox?: boolean | undefined }) {
  const w = appUpdatedWords(usePageLang());
  const [open, setOpen] = useState(false);
  const reload = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(UPDATED, show);
    return () => window.removeEventListener(UPDATED, show);
  }, []);
  return (
    <AlertDialog open={open} onOpenChange={() => undefined}>
      <AlertDialogContent initialFocus={reload} className="w-full max-w-[460px]">
        <AlertDialogTitle>{w.title}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2">
          {w.text}
          {keepsOutbox && <span className="mt-1 block">{w.outboxSafe}</span>}
        </AlertDialogDescription>
        <AlertDialogFooter className="mt-5">
          <Button ref={reload} color="primary" onClick={() => window.location.reload()}>
            {w.reload}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** How often an open page asks which version is live. */
const CHECK_MS = 5 * 60_000;

/** The live version's commit, or null when the app has none (local development) or there is no signal. */
export async function liveVersion(): Promise<string | null> {
  let res: Response;
  try {
    res = await fetch(RELEASE_PATH, { cache: "no-store" });
  } catch (e) {
    // No signal (fetch fails with a TypeError): the next check asks again.
    if (e instanceof TypeError) return null;
    throw e;
  }
  if (!res.ok) return null;
  const { version } = (await res.json()) as { version: unknown };
  return typeof version === "string" ? version : null;
}

/**
 * REL-16: asks which version is live every few minutes and whenever the tab
 * comes back into view, and calls onNewer once when it is not `built`. Returns
 * the function that stops it.
 */
export function watchRelease(built: string, onNewer: () => void): () => void {
  let done = false;
  const check = async () => {
    if (done || document.visibilityState !== "visible") return;
    const live = await liveVersion();
    if (done || !live || live === built) return;
    done = true;
    onNewer();
  };
  const timer = setInterval(check, CHECK_MS);
  document.addEventListener("visibilitychange", check);
  void check();
  return () => {
    done = true;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

/**
 * REL-16: once a newer version is live, a toast that stays until the person
 * acts: "A new version is ready. Finish what you are typing, then reload." with
 * one Reload button. Until then the page keeps working on its own version (the
 * previous release runs beside the new one), so nothing typed is lost by
 * waiting. Inside a ToastProvider, in every app's layout.
 */
export function UpdateReady({ keepsOutbox }: { keepsOutbox?: boolean | undefined }) {
  const toast = useToast();
  // useToast gives a new object on every render, and adding a toast renders
  // again: the watch must not restart with it, or it adds a toast on each turn.
  const latest = useRef(toast);
  useEffect(() => {
    latest.current = toast;
  }, [toast]);
  useEffect(() => {
    // The build's commit, put in by Next.js; none in local development.
    const built = process.env.NEXT_DEPLOYMENT_ID;
    if (!built) return;
    return watchRelease(built, () => {
      const t = appUpdatedWords(pageLang());
      latest.current.add({
        title: t.readyTitle,
        description: keepsOutbox ? `${t.readyText} ${t.outboxSafe}` : t.readyText,
        timeout: 0,
        actionProps: { children: t.reload, onClick: () => window.location.reload() },
      });
    });
  }, [keepsOutbox]);
  return null;
}

/** The page's language, from <html lang>, or the browser's when the layout did not draw. */
function usePageLang(): Lang {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => setLang(pageLang()), []);
  return lang;
}

/** The page's language now, from <html lang> or the browser. */
function pageLang(): Lang {
  const page = document.documentElement.lang || navigator.language;
  return page.startsWith("es") ? "es" : "en";
}

/** Inside the app frame the page already has its <main>; alone (the layout failed) this is the page. */
function Frame({ children, full }: { children: ReactNode; full?: boolean | undefined }) {
  if (full) return <main className="grid min-h-dvh place-items-center bg-base-200 px-5 py-16">{children}</main>;
  return <div className="grid flex-1 place-items-center px-5 py-16">{children}</div>;
}

/** "The app was updated. Reload to go on." with one Reload button that loads the page again from the server. */
export function AppUpdated({ keepsOutbox, full }: { keepsOutbox?: boolean | undefined; full?: boolean | undefined }) {
  const w = appUpdatedWords(usePageLang());
  return (
    <Frame full={full}>
      <EmptyState
        icon={<RefreshCw aria-hidden />}
        title={w.title}
        description={
          <>
            {w.text}
            {keepsOutbox && <span className="mt-1 block">{w.outboxSafe}</span>}
          </>
        }
        actions={
          <Button color="primary" onClick={() => window.location.reload()}>
            {w.reload}
          </Button>
        }
      />
    </Frame>
  );
}

/**
 * The page error for an app with none of its own: AppUpdated after a release,
 * otherwise a plain "couldn't load" with Try again.
 */
export function AppError({ error, reset, keepsOutbox, full }: { error: unknown; reset: () => void; keepsOutbox?: boolean | undefined; full?: boolean | undefined }) {
  if (isAppUpdated(error)) return <AppUpdated keepsOutbox={keepsOutbox} full={full} />;
  return <PlainError reset={reset} full={full} />;
}

function PlainError({ reset, full }: { reset: () => void; full?: boolean | undefined }) {
  const w = appUpdatedWords(usePageLang());
  return (
    <Frame full={full}>
      <EmptyState icon={<CircleAlert aria-hidden />} title={w.errorTitle} description={w.errorText} actions={<Button color="primary" onClick={reset}>{w.tryAgain}</Button>} />
    </Frame>
  );
}
