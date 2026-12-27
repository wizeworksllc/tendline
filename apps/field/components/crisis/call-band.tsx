"use client";

import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import { AlertContent, Button, Status } from "@wizeworks/silicaui-react";
import { crisisFrameWords } from "@tendline/i18n";
import { callClock, callDuration, clockTime } from "@tendline/ui/crisis-frame";
import { Check, ChevronLeft, PhoneOff, Siren, Undo2, UserPlus, WifiOff } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";
import { callTime, mark911 } from "@/lib/crisis-call";
import type { CallProps } from "./picks";

/** A quiet button on graphite: an outline in the band's own light ink (Silica's --btn-* variables, theme tokens). */
const LIGHT = "[--btn-accent-content:var(--color-neutral)] [--btn-accent:var(--color-neutral-content)] [--btn-ink:var(--color-neutral-content)]";

/**
 * CRISIS-02: the call itself, on the crisis band's graphite (components.md,
 * Crisis mode): the clock, the initials and what the caller is to them, never
 * a name, since a band can be read across a room. Under 1024 px it is the top
 * bar and the two actions sit at the foot of the screen; from there they are here.
 */
export function CallBand({ initials, caller, seconds, running, after, keep, offline, onSend, onEnd, onBack, endLabel }: {
  initials: string;
  /** What the caller is to them: "mother". */
  caller: string;
  seconds: number;
  /** The clock still counts. */
  running: boolean;
  /** Saving the call: the way back is to the call. */
  after: boolean;
  keep: "saved" | "saving" | "screen";
  offline: boolean;
  onSend: () => void;
  onEnd: () => void;
  onBack: () => void;
  endLabel: string;
}) {
  const { lang, t } = useWords();
  const w = t.crisis;
  const fw = crisisFrameWords(lang);
  return (
    <div role="region" aria-label={running ? fw.band : fw.ended} data-crisis-band="" className="flex min-h-16 items-center gap-1 bg-neutral py-1.5 pr-4 pl-1.5 text-neutral-content md:pr-8 md:pl-5 lg:min-h-18 lg:gap-5 lg:px-10">
      {after ? (
        <Button variant="ghost" shape="square" aria-label={w.backToCall} onClick={onBack} className={`lg:hidden ${LIGHT}`}>
          <ChevronLeft aria-hidden />
        </Button>
      ) : (
        <Link href="/crisis" aria-label={w.leave} className={`btn btn-ghost btn-square lg:hidden ${LIGHT}`}>
          <ChevronLeft aria-hidden />
        </Link>
      )}
      <div className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center lg:gap-5">
        <span className="flex items-center gap-2 lg:gap-5">
          <span className="flex items-center gap-2.5 font-semibold max-xl:contents">
            {/* A still dot, no ping (do-not-do §4). */}
            {running && <Status color="error" aria-hidden />}
            <span className="max-xl:sr-only">{running ? fw.live : fw.ended}</span>
          </span>
          <span className="sr-only">{fw.callTime}</span>
          <time dateTime={callDuration(seconds)} className="text-2xl leading-tight font-semibold tabular-nums lg:text-3xl">{callClock(seconds)}</time>
          {!running && <span aria-hidden className="text-sm max-sm:hidden xl:hidden">{fw.ended}</span>}
          {/* At most once a minute, never each second. */}
          <span className="sr-only" aria-live="polite">{running ? fw.running(Math.floor(seconds / 60)) : fw.lasted(Math.ceil(seconds / 60))}</span>
        </span>
        <span className="truncate text-sm text-neutral-content/80 lg:text-base">{initials}. {w.callerIs(caller)}</span>
      </div>
      <span role="status" className="flex shrink-0 items-center gap-1.5 text-sm text-neutral-content/80">
        {offline ? <WifiOff aria-hidden className="size-4 shrink-0" /> : keep === "saved" && <Check aria-hidden className="size-4 shrink-0" />}
        {offline ? (
          <span className="flex max-w-36 flex-col leading-tight lg:max-w-none lg:flex-row lg:gap-1">
            <span>{w.noSignal}</span>
            <span>{keep === "screen" ? w.screenOnly : w.noSignalKept}</span>
          </span>
        ) : (
          <span className="max-lg:max-w-36">{keep === "screen" ? w.screenOnly : keep === "saved" ? w.draftSaved : w.draftSaving}</span>
        )}
      </span>
      <span className="flex shrink-0 gap-2 max-lg:hidden">
        {after ? (
          <Button variant="outline" onClick={onBack} className={LIGHT}>
            <Undo2 aria-hidden />
            {w.backToCall}
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={onSend} className={LIGHT}>
              <UserPlus aria-hidden />
              {w.sendTitle}
            </Button>
            <Button onClick={onEnd}>
              <PhoneOff aria-hidden />
              {endLabel}
            </Button>
          </>
        )}
      </span>
    </div>
  );
}

/** When to stop coaching and send help: in view for the whole call, and one tap keeps the time 911 was called. */
export function DangerStrip({ call, set }: CallProps) {
  const { t, f } = useWords();
  const w = t.crisis;
  const at = call.emergencyCalledAt;
  return (
    <div className="bg-base-100">
      <PageNote color="error" role="region" aria-label={w.dangerAsk} className="flex min-h-15 flex-row items-center gap-3 rounded-none border-x-0 border-t-0 px-4 py-2 md:px-8 lg:px-10" icon={<Siren aria-hidden />}>
        <AlertContent className="min-w-0 flex-1">
          <p role="status">
            <strong className="font-semibold">{at ? w.calledAt(f.clock(at.time)) : w.dangerAsk}</strong> {at ? w.calledLogged : w.dangerTell}
          </p>
        </AlertContent>
        <Button variant="outline" color="error" aria-label={at ? w.undoCalled : w.markCalledLong} onClick={() => set(mark911(call, at ? null : callTime(call, Date.now())))} className="shrink-0 [&:not(:hover)]:bg-base-100">
          {at ? w.undo : w.markCalled}
        </Button>
      </PageNote>
    </div>
  );
}

/** "Tried at 6:41 PM", on the device clock. */
export function useTriedAt() {
  const { lang, t } = useWords();
  return (at: number) => t.crisis.triedAt(clockTime(at, lang));
}
