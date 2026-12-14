"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button, EmptyState } from "@wizeworks/silicaui-react";
import { appUpdatedWords, type Lang } from "@tendline/i18n";
import { CircleAlert, RefreshCw } from "../../icons";

/**
 * REL-02 PLAT-08: a release reached the server while this page was open, and
 * the page asked for something the new version no longer has: a server action
 * (Next's UnrecognizedActionError) or a script file (a chunk load error). Only a
 * full reload fixes it. Each app builds with NEXT_DEPLOYMENT_ID, so a page move
 * after a release reloads on its own; this covers a button pressed on the old page.
 */
export function isAppUpdated(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  const text = typeof message === "string" ? message : "";
  if (name === "UnrecognizedActionError" || name === "ChunkLoadError") return true;
  return /Server Action "[^"]*" was not found on the server/.test(text) || /Loading (CSS )?chunk [^ ]+ failed/i.test(text);
}

/** The page's language, from <html lang>, or the browser's when the layout did not draw. */
function usePageLang(): Lang {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    const page = document.documentElement.lang || navigator.language;
    setLang(page.startsWith("es") ? "es" : "en");
  }, []);
  return lang;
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
