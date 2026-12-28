"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  Button,
  Card,
  CardBody,
  Checkbox,
  Heading,
  Status,
} from "@wizeworks/silicaui-react";
import { crisisFrameWords, LOCALES, type CrisisFrameWords, type CrisisKeep, type Lang } from "@tendline/i18n";
import { PhoneOff, UserPlus, WifiOff } from "../../icons.ts";
import { useOpenCrisisCall } from "../crisis-call/crisis-call.tsx";
import { callClock, callDuration, currentStep, leaveTarget } from "./crisis-call.ts";

// Crisis mode (components.md, CrisisFrame): the screen a crisis call is logged
// on, in the staff and consultant apps. A graphite band with the running call,
// the client's plan steps pinned beside the form, navigation dimmed but working,
// and a question before anything takes the tab away from the call.

/** One step of the client's signed plan, keyed by its title (the call saves the titles tried). */
export interface CrisisStep {
  title: string;
  do?: string;
  say?: string;
}

/** The step titles tried on this call, each with when it was ticked (device clock), or null when not known. */
export type TriedSteps = Record<string, number | null>;

const subscribeOnline = (on: () => void) => {
  window.addEventListener("online", on);
  window.addEventListener("offline", on);
  return () => {
    window.removeEventListener("online", on);
    window.removeEventListener("offline", on);
  };
};

/** Whether the device says it has a connection. A request that never arrives says so too: pass that to the frame as `offline`. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

/** A moment on the reader's device clock, as "3:42 PM" (D-26). */
/** Spanish reads "4:05 a. m." as the rest of the app writes it, never "a.m.", with no break inside. */
export const clockTime = (at: number, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALES[lang], { hour: "numeric", minute: "2-digit" }).format(at).replace(/([ap])\.\s?m\./, "$1.\u00a0m.");

export interface CrisisBandProps {
  w: CrisisFrameWords;
  seconds: number;
  /** The phone line says the call is over: the clock is its length, and stands still. */
  ended?: boolean;
  initials: string;
  caller: string;
  /** What the band says about where the typing is kept. */
  status: string;
  offline: boolean;
  ending: boolean;
  onEndCall: () => void;
  onSendConsultant: () => void;
  /** The polite summary for screen readers, changed at most once a minute. */
  summary: string;
  /** Negative margins and matching padding that take the band to the page panel's edges. */
  bleed?: string;
  /** Where the band sticks: under the app's header, and at the top of the app's scroll box (its top padding pulled back, so nothing shows above the band). */
  stick?: string;
}

/**
 * The graphite band (consultant canvas, CrisisCallDesktop): the only dark band
 * in the product, never reused. Full-bleed, no radius. Initials only, never
 * the name: the band can be read across a room. Until the band is 56 rem wide
 * it has two lines: the dot, clock, initials and the two actions; then the
 * caller and the status. Under 42 rem (a phone) the two actions take a row of
 * their own, both with their words: nobody guesses an icon during a crisis.
 * It goes by its own width, not the screen's.
 */
export function CrisisBand(p: CrisisBandProps) {
  const { w } = p;
  const caller = p.caller ? w.callerIs(p.caller) : w.noCaller;
  return (
    <div
      role="region"
      aria-label={w.band}
      data-crisis-band=""
      className={`sticky z-10 flex flex-col gap-1 bg-neutral py-2.5 text-neutral-content @4xl:flex-row @4xl:items-center @4xl:gap-4 ${p.stick ?? "top-14 lg:top-0"} ${p.bleed ?? "px-4"}`}
    >
      {/* A 360 px phone: tighter gaps, a square icon button and narrower padding, so the initials keep their room. */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-2 @sm:gap-x-2.5 @md:gap-x-4 @2xl:flex-nowrap @4xl:contents">
        {/* The live dot and label; a still dot, no ping (do-not-do §4). */}
        <span className="flex shrink-0 items-center gap-2 font-semibold whitespace-nowrap">
          {!p.ended && <Status color="error" aria-hidden />}
          <span className="@max-lg:sr-only">{p.ended ? w.ended : w.live}</span>
        </span>
        <span className="sr-only">{w.callTime}</span>
        <time dateTime={callDuration(p.seconds)} className="text-lg font-semibold tabular-nums">
          {callClock(p.seconds)}
        </time>
        <span className="sr-only" aria-live="polite">
          {p.summary}
        </span>
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5 text-neutral-content/80 @4xl:min-w-44">
          <span className="sr-only">{w.client}</span>
          <span className="font-semibold text-neutral-content">{p.initials}</span>
          {/* Beside the initials only when the band is one line; it wraps there, never cut off. */}
          <span className="hidden min-w-0 wrap-break-word @4xl:inline">· {caller}</span>
        </span>
        <span className="hidden min-w-0 shrink items-center gap-1.5 text-sm @4xl:flex @4xl:max-w-72" data-crisis-status="">
          {p.offline && <WifiOff aria-hidden className="size-4 shrink-0" />}
          <span>{p.status}</span>
        </span>
        <span className="order-last grid w-full grid-cols-2 gap-2 @2xl:order-none @2xl:flex @2xl:w-auto @2xl:shrink-0 @2xl:items-center">
          {/* The quieter action: an outline in the band's own light ink (Silica's --btn-* variables, theme tokens). */}
          <Button
            variant="outline"
            className="min-h-11 @max-2xl:h-auto @max-2xl:px-2 @max-2xl:py-1.5 @max-2xl:leading-tight @max-2xl:whitespace-normal [--btn-accent-content:var(--color-neutral)] [--btn-accent:var(--color-neutral-content)] [--btn-ink:var(--color-neutral-content)]"
            onClick={p.onSendConsultant}
            data-send-consultant=""
          >
            <UserPlus aria-hidden className="@max-sm:hidden" />
            {w.sendConsultant}
          </Button>
          {/* Ending the call saves it: the normal way to finish, so the light default button, not red. */}
          <Button className="min-h-11 @max-2xl:h-auto @max-2xl:px-2 @max-2xl:py-1.5 @max-2xl:leading-tight @max-2xl:whitespace-normal" onClick={p.onEndCall} disabled={p.ending} data-end-call="">
            {/* Half a 360 px phone holds the words in Spanish only without the icon. */}
            <PhoneOff aria-hidden className="@max-sm:hidden" />
            {p.ending ? w.ending : w.endCall}
          </Button>
        </span>
      </div>
      {/* Under the first line until the band is wide enough for one: the caller (if not shown above) and where the typing is kept. */}
      <p className="flex min-w-0 items-start gap-1.5 text-xs @4xl:hidden">
        {p.offline && <WifiOff aria-hidden className="mt-px size-3.5 shrink-0" />}
        <span className="block first-letter:uppercase">
          <span className="font-semibold">{caller} · </span>
          {p.status}
        </span>
      </p>
    </div>
  );
}

export interface PinnedStepsProps {
  w: CrisisFrameWords;
  lang: Lang;
  title: string;
  steps: CrisisStep[];
  tried: TriedSteps;
  onTry: (title: string, tried: boolean) => void;
}

/** A step's words without the quote marks around them, in one pass (no backtracking regex on plan text). */
export function unquote(text: string): string {
  let from = 0;
  let to = text.length;
  while (from < to && (text[from] === '"' || text[from] === "“")) from++;
  while (to > from && (text[to - 1] === '"' || text[to - 1] === "”")) to--;
  return text.slice(from, to);
}

/**
 * The plan's steps at the lg step (19 px), beside the form (CrisisCallDesktop): numbered,
 * the current one with a primary line and tint, a box at the end of each row
 * to tick it, and the ticked ones with when.
 */
export function PinnedSteps({ w, lang, title, steps, tried, onTry }: PinnedStepsProps) {
  const current = currentStep(steps.map((s) => s.title), tried);
  return (
    <Card>
      <CardBody className="gap-3">
        <Heading level={2} size={6} id="crisis-steps">
          {title}
        </Heading>
        <ol aria-labelledby="crisis-steps" className="flex flex-col gap-2">
          {steps.map((s, i) => {
            const at = tried[s.title];
            const done = s.title in tried;
            const now = i === current;
            return (
              <li
                key={s.title}
                data-step={done ? "tried" : now ? "current" : "todo"}
                aria-current={now ? "step" : undefined}
                // The current step's 1 px primary line and tint: a state marker, not a box around every step.
                className={`rounded-box p-3.5 ${now ? "bg-primary/10 outline outline-primary" : ""}`}
              >
                <label className="flex cursor-pointer items-start gap-3.5">
                  <span aria-hidden className={`w-5 shrink-0 font-mono text-xl leading-tight ${now ? "text-primary" : "text-secondary"}`}>
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-lg leading-tight font-semibold">{s.title}</span>
                    {now && <span className="text-sm font-semibold text-primary">{w.current}</span>}
                    {done && <span className="text-sm text-secondary">{at ? w.triedAt(clockTime(at, lang)) : w.tried}</span>}
                    {s.do && <span className="text-secondary">{s.do}</span>}
                    {s.say && <span className="text-secondary">{w.say(unquote(s.say))}</span>}
                  </span>
                  <Checkbox
                    color="primary"
                    className="mt-1 shrink-0"
                    checked={done}
                    aria-label={w.markTried(s.title)}
                    onChange={(e) => onTry(s.title, e.target.checked)}
                  />
                </label>
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}

/**
 * "Call still running. Leave anyway?": while `active`, a link away from the page asks first, and closing or
 * reloading the tab gets the browser's own question. A new tab, a download and a phone link never ask.
 */
export function LeaveQuestion({ w, keep, active = true, onLeave }: { w: CrisisFrameWords; keep: CrisisKeep; active?: boolean; onLeave?: (href: string) => void }) {
  const leaving = useRef(false);
  const stay = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    const unload = (e: BeforeUnloadEvent) => {
      if (leaving.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const click = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      const to = leaveTarget(
        { button: e.button, modified: e.metaKey || e.ctrlKey || e.shiftKey || e.altKey, defaultPrevented: e.defaultPrevented, href: a.href, target: a.target, download: a.hasAttribute("download") },
        new URL(window.location.href),
      );
      if (!to) return;
      // Captured on the document, so the app's router never sees the click.
      e.preventDefault();
      e.stopPropagation();
      setAsking(to);
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [active]);

  const leave = () => {
    if (!asking) return;
    leaving.current = true;
    const to = asking;
    setAsking(null);
    if (onLeave) onLeave(to);
    else window.location.assign(to);
  };

  return (
    <AlertDialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
      <AlertDialogContent initialFocus={stay} className="w-full max-w-[460px]">
        <AlertDialogTitle>{w.leaveTitle}</AlertDialogTitle>
        <AlertDialogDescription className="mt-3">{w.leaveBody(keep)}</AlertDialogDescription>
        <AlertDialogFooter className="mt-5 flex-wrap">
          <Button ref={stay} onClick={() => setAsking(null)}>
            {w.stay}
          </Button>
          <Button color="error" onClick={leave}>
            {w.leave}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface CrisisFrameProps {
  lang: Lang;
  /** When the call screen opened (device clock): the timer runs from here. */
  startedAt: number;
  /** How long the call lasted, when the phone line already says it is over: no timer runs. */
  endedSeconds?: number | null;
  initials: string;
  /** "Who called", once it is filled. */
  caller: string;
  /** Where the typing is kept: only this screen's memory, or encrypted on the device. */
  keep: CrisisKeep;
  /** When the device last kept it; null before the first save or when kept on the screen. */
  savedAt: number | null;
  /** The device has no connection, or the last request never arrived. */
  offline: boolean;
  /** The plan's steps section title; the steps panel shows only when there are steps. */
  stepsTitle?: string;
  steps: CrisisStep[];
  tried: TriedSteps;
  onTry: (title: string, tried: boolean) => void;
  /** Runs the screen's own save. */
  onEndCall: () => void;
  ending: boolean;
  onSendConsultant: () => void;
  /** Negative margins and matching padding that take the band to the page panel's edges, as the app pads its pages. */
  bleed?: string;
  stick?: string;
  /** Go to a link after "Leave anyway"; a full page load when not given. */
  onLeave?: (href: string) => void;
  /** Right under the steps on every width: the line to call 911, or why there are no steps. */
  aside?: ReactNode;
  /** Under the steps from 768 px, after the form on a phone: the rest of the plan, the last calls. */
  more?: ReactNode;
  /** The call form. */
  children: ReactNode;
}

/**
 * CRISIS-02, CRISIS-03: the crisis call screen's frame. Phones read the band,
 * then the steps, then the form; from 768 px the steps stay in view beside the form.
 */
export function CrisisFrame(p: CrisisFrameProps) {
  const w = crisisFrameWords(p.lang);
  const [now, setNow] = useState(p.startedAt);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const ended = p.endedSeconds != null;
  // CRISIS-07: the red button in the navigation shows this call's time.
  useOpenCrisisCall(p.startedAt, p.endedSeconds ?? null);
  const seconds = ended ? p.endedSeconds! : Math.floor((now - p.startedAt) / 1000);

  useEffect(() => {
    // Dims the sidebar, dock and phone bar (tendline.css) while they keep working.
    document.documentElement.setAttribute("data-crisis-call", "");
    return () => document.documentElement.removeAttribute("data-crisis-call");
  }, []);

  const status = p.offline ? w.offline(p.keep) : w.kept(p.keep, p.keep === "device" && p.savedAt ? clockTime(p.savedAt, p.lang) : null);

  return (
    <div data-crisis-frame="" className="@container flex flex-col gap-4 md:gap-5">
      <CrisisBand
        w={w}
        seconds={seconds}
        ended={ended}
        initials={p.initials}
        caller={p.caller.trim()}
        status={status}
        offline={p.offline}
        ending={p.ending}
        onEndCall={p.onEndCall}
        onSendConsultant={p.onSendConsultant}
        summary={ended ? w.lasted(Math.ceil(seconds / 60)) : w.running(Math.floor(seconds / 60))}
        {...(p.bleed ? { bleed: p.bleed } : {})}
        {...(p.stick ? { stick: p.stick } : {})}
      />
      <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start md:gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] xl:gap-page">
        {/* A phone reads steps, form, then the rest; from 768 px the steps column stays in view beside the form. */}
        <div className="contents md:sticky md:top-[10.5rem] md:flex md:max-h-[calc(100dvh-11.5rem)] md:min-w-0 md:flex-col md:gap-5 md:overflow-y-auto lg:top-[7rem] lg:max-h-[calc(100dvh-8.5rem)]">
          <div className="order-1 flex min-w-0 flex-col gap-4 md:gap-5">
            {p.steps.length > 0 && <PinnedSteps w={w} lang={p.lang} title={p.stepsTitle ?? w.steps} steps={p.steps} tried={p.tried} onTry={p.onTry} />}
            {p.aside}
          </div>
          {p.more && <div className="order-3 flex min-w-0 flex-col gap-4 md:gap-5">{p.more}</div>}
        </div>
        <div className="order-2 min-w-0">{p.children}</div>
      </div>

      <LeaveQuestion w={w} keep={p.keep} {...(p.onLeave ? { onLeave: p.onLeave } : {})} />
    </div>
  );
}

export { callClock, callDuration, currentStep, leaveTarget } from "./crisis-call.ts";
