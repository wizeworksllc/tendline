"use client";
// PLAT-01 automatic logoff on the consultant app (hipaa-compliance.md): the app
// locks after LOCK_MINUTES without use, and the 6-digit lock code the person
// chose on this phone opens it again, with or without a signal. LOCK_TRIES
// wrong codes sign the person out. The sign-in itself still ends after
// SESSION_HOURS. The first time someone signs in on a phone, they choose the
// code before the app opens.
import { PageNote } from "../page-note/page-note";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AlertContent, AlertTitle, Button, Heading, PinInput } from "@wizeworks/silicaui-react";
import { LOCK_CODE_LENGTH, LOCK_TRIES, LOCKED_OUT, type Branding } from "@tendline/contracts";
import { authWords, type AuthWords, type Lang } from "@tendline/i18n";
import { AuthFrame } from "./auth-frame";
import { lastUse, markUse, watchUse } from "./last-use";
import { checkLockCode, forgetLockCode, hasLockCode, saveLockCode, tooEasy, wrongTries } from "./lock-code";

type State = "loading" | "choose" | "locked" | "open";

/** Hides the app under the lock, and keeps focus and screen readers out of it. */
function hideApp(hidden: boolean) {
  if (hidden) document.documentElement.setAttribute("data-locked", "");
  else document.documentElement.removeAttribute("data-locked");
  for (const el of Array.from(document.body.children)) {
    if (el instanceof HTMLElement && !el.hasAttribute("data-app-lock")) el.inert = hidden;
  }
}

/** Ends the session. The lock code goes too, so the next sign-in chooses a new one. */
export async function leave(userId: string, note: string): Promise<void> {
  forgetLockCode(userId);
  await fetch("/api/v1/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
  location.assign(`/sign-in?out=${note}`);
}

/** Put it only on pages for someone signed in. `name` is who is signed in, shown on the lock. It draws in the sign-in frame, with the agency's mark. */
export function AppLock({ branding, minutes, lang, userId, name }: { branding: Branding; minutes: number; lang: Lang; userId: string; name: string }) {
  const t = authWords(lang);
  const [state, setState] = useState<State>("loading");
  const live = useRef<State>("loading");
  const go = (next: State) => {
    live.current = next;
    setState(next);
    hideApp(next !== "open");
  };

  useEffect(() => {
    const limit = minutes * 60_000;
    if (!hasLockCode(userId)) go("choose");
    else if (Date.now() - lastUse() >= limit) go("locked");
    else {
      markUse();
      go("open");
    }
    const stop = watchUse(() => live.current === "open");
    const tick = () => {
      if (live.current === "open" && Date.now() - lastUse() >= limit) go("locked");
    };
    const timer = setInterval(tick, 5_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [minutes, userId]);

  if (state === "open" || state === "loading") return null;
  const opened = () => {
    markUse();
    go("open");
  };
  return createPortal(
    <div data-app-lock="" role="dialog" aria-modal="true" aria-labelledby="app-lock-title" className="fixed inset-0 z-[100] overflow-y-auto">
      <AuthFrame branding={branding} lang={lang} help={false}>
        {state === "choose" ? (
          <Choose t={t} minutes={minutes} userId={userId} onDone={opened} />
        ) : (
          <Locked t={t} userId={userId} name={name} onOpen={opened} />
        )}
      </AuthFrame>
    </div>,
    document.body,
  );
}

export function Problem({ text }: { text: string }) {
  return (
    <PageNote color="error" role="alert">
      <AlertContent>
        <AlertTitle>{text}</AlertTitle>
      </AlertContent>
    </PageNote>
  );
}

function Choose({ t, minutes, userId, onDone }: { t: AuthWords; minutes: number; userId: string; onDone: () => void }) {
  const [first, setFirst] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const full = first.length === LOCK_CODE_LENGTH && again.length === LOCK_CODE_LENGTH;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!full) return;
    const fault = tooEasy(first) ? t.lockTooEasy : first !== again ? t.lockMismatch : null;
    if (fault) {
      setError(fault);
      setFirst("");
      setAgain("");
      return;
    }
    setBusy(true);
    await saveLockCode(userId, first);
    onDone();
  };
  return (
    <form className="flex flex-col gap-5" noValidate onSubmit={(e) => void save(e)}>
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4} id="app-lock-title">{t.lockSetTitle}</Heading>
        <p className="text-sm text-secondary">{t.lockSetLede(minutes)}</p>
      </div>
      {error && <Problem text={error} />}
      <div className="flex flex-col gap-2">
        <span id="lock-new" className="text-sm font-medium">{t.lockNew}</span>
        <PinInput key={`a${error}`} length={LOCK_CODE_LENGTH} size="lg" mask value={first} onValueChange={setFirst} autoFocus disabled={busy} aria-labelledby="lock-new" className="justify-between" />
      </div>
      <div className="flex flex-col gap-2">
        <span id="lock-again" className="text-sm font-medium">{t.lockAgain}</span>
        <PinInput key={`b${error}`} length={LOCK_CODE_LENGTH} size="lg" mask value={again} onValueChange={setAgain} disabled={busy} aria-labelledby="lock-again" className="justify-between" />
      </div>
      <Button type="submit" color="primary" block loading={busy} disabled={!full}>{t.lockSave}</Button>
    </form>
  );
}

function Locked({ t, userId, name, onOpen }: { t: AuthWords; userId: string; name: string; onOpen: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const used = wrongTries(userId);
    return used > 0 ? t.lockWrong(LOCK_TRIES - used) : null;
  });
  const open = async (typed: string) => {
    if (typed.length !== LOCK_CODE_LENGTH || busy) return;
    setBusy(true);
    const ok = await checkLockCode(userId, typed);
    setBusy(false);
    if (ok) return onOpen();
    const left = LOCK_TRIES - wrongTries(userId);
    if (left <= 0) return void leave(userId, LOCKED_OUT);
    setError(t.lockWrong(left));
    setCode("");
  };
  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void open(code);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Heading level={1} size={4} id="app-lock-title">{t.lockTitle}</Heading>
        <p className="text-sm text-secondary">{t.lockLede(name)}</p>
      </div>
      {error && <Problem text={error} />}
      <div className="flex flex-col gap-2">
        <span id="lock-code" className="text-sm font-medium">{t.lockCode}</span>
        <PinInput
          length={LOCK_CODE_LENGTH}
          size="lg"
          mask
          value={code}
          onValueChange={setCode}
          onComplete={(v) => void open(v)}
          autoFocus
          disabled={busy}
          aria-labelledby="lock-code"
          aria-invalid={Boolean(error)}
          {...(error ? { color: "error" as const } : {})}
          className="justify-between"
        />
      </div>
      <Button type="submit" color="primary" block loading={busy} disabled={code.length !== LOCK_CODE_LENGTH}>{t.lockOpen}</Button>
      <p className="flex flex-wrap items-center justify-center gap-x-1 text-sm text-secondary">
        {t.lockForgot}
        <Button type="button" variant="link" size="sm" onClick={() => void leave(userId, "1")}>{t.lockSignOut}</Button>
      </p>
    </form>
  );
}
