"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertDescription, AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle, Button, Heading } from "@wizeworks/silicaui-react";
import { CRISIS_CONCERNS, type CrisisGoer, type LocalTime, type PhoneCall, type PlanStep } from "@tendline/contracts";
import { crisisFrameWords } from "@tendline/i18n";
import { LeaveQuestion, useOnline } from "@tendline/ui/crisis-frame";
import { Check, CircleAlert, Clock, PhoneOff, UserPlus } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { PAGE } from "@/components/app-bar";
import { CallBand, DangerStrip } from "@/components/crisis/call-band";
import { LogCard } from "@/components/crisis/log-card";
import type { Caller } from "@/components/crisis/picks";
import { FactsCard, SaveFields } from "@/components/crisis/save-step";
import { SendSheet, type Colleague } from "@/components/crisis/send-sheet";
import { StepList } from "@/components/crisis/step-list";
import { useWords } from "@/components/lang";
import { callMinutes, callSeconds, endCall, missingFrom, newCall, OTHER } from "@/lib/crisis-call";
import { useCrisisDraft } from "@/lib/use-crisis-draft";
import { useNow } from "@/lib/use-now";
import { logCall } from "../actions";
import { PAGE_TITLE } from "@/lib/title";

export interface CallScreenProps {
  person: { id: string; name: string; initials: string; uci: string | null };
  me: string;
  /** The server's time now, on the reader's clock. */
  started: LocalTime;
  /** CRISIS-06: the call from the crisis number this log is for. */
  phoneCall: PhoneCall | null;
  plan: { id: string; steps: PlanStep[] } | null;
  callers: Caller[];
  goers: CrisisGoer[];
  staff: Colleague[];
  /** In place of the steps, with no signed plan: who to ring. */
  noPlan: ReactNode;
  /** Who to call, and where they are. */
  help: ReactNode;
  /** The last calls about them. */
  before: ReactNode;
}

/**
 * CRISIS-02, CRISIS-03: a crisis call in two steps. On the call: the plan's
 * steps, a short log, who to ring and where they are. "End call" stops the
 * clock and opens the second: what is still missing, then "Save call". Nothing
 * is sent before that. Leaving the screen does not end the call (lib/use-crisis-draft.ts).
 */
export function CallScreen({ person, me, started, phoneCall, plan, callers, goers, staff, noPlan, help, before }: CallScreenProps) {
  const router = useRouter();
  const { lang, t, f } = useWords();
  const w = t.crisis;
  const fw = crisisFrameWords(lang);
  const { call, set, keep, kept, drop } = useCrisisDraft(() =>
    newCall({
      clientId: person.id,
      initials: person.initials,
      by: me,
      when: phoneCall?.receivedAt ?? started,
      phoneCall,
      openedAt: Date.now(),
      caller: phoneCall ? f.phone(phoneCall.from) : "",
    }),
  );
  const after = call.stage === "after";
  const over = call.phoneCall?.seconds != null;
  const running = !after && !over;
  const now = useNow(call.openedAt, running);
  const online = useOnline();
  const [unreachable, setUnreachable] = useState(false);
  const offline = !online || unreachable;
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  /** How many times "Save call" was tapped with an answer missing. */
  const [asked, setAsked] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const keepIt = useRef<HTMLButtonElement>(null);

  // Dims the sidebar during the call (tendline.css); it still works.
  useEffect(() => {
    if (after) return;
    document.documentElement.setAttribute("data-crisis-call", "");
    return () => document.documentElement.removeAttribute("data-crisis-call");
  }, [after]);

  function go(stage: "call" | "after") {
    set(stage === "after" ? { stage, endedAt: Date.now() } : { stage, endedAt: null, leftOpen: false });
    setAsked(0);
    setError(null);
    // The new step starts at its title, for the eye and for a screen reader.
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "center" });
    });
  }

  const missing = missingFrom(call);
  const minutes = callMinutes(call, now);

  async function save() {
    setError(null);
    if (missing.length || minutes === null) {
      setAsked((n) => n + 1);
      const asks = minutes === null ? [...missing, "minutes"] : missing;
      // After the card that holds it has opened: the first question with no answer.
      requestAnimationFrame(() => {
        const at = document.querySelector(asks.map((k) => `[data-ask="${k}"]`).join(", "));
        at?.querySelector<HTMLElement>("input, textarea, select, button")?.focus({ preventScroll: true });
        at?.scrollIntoView({ block: "center" });
      });
      return;
    }
    setSaving(true);
    const ending = await endCall(
      () =>
        logCall({
          ...(call.phoneCall ? { phoneCallId: call.phoneCall.id } : {}),
          clientId: person.id,
          takenBy: me,
          receivedAt: call.when,
          minutes,
          caller: call.caller.trim(),
          concerns: CRISIS_CONCERNS.filter((k) => call.concerns.includes(k)),
          stepsUsed: plan?.steps.map((s) => s.title).filter((x) => x in call.tried) ?? [],
          emergencyCalledAt: call.emergencyCalledAt,
          situation: call.situation.trim(),
          actions: call.actions.trim(),
          outcome: call.outcome!,
          followUp: call.followUp,
          followUpStaffId: call.followUp === "none" ? null : call.doer,
          followUpNote: call.followUp === "none" ? "" : call.followUpNote.trim(),
        }),
      online,
    );
    setUnreachable(!ending.sent);
    if (!ending.sent || ending.result.error !== null) {
      setError(ending.sent ? ending.result.error : w.notSent[keep]);
      setSaving(false);
      return;
    }
    await drop();
    router.replace("/crisis?saved=1");
  }

  async function discard() {
    await drop();
    router.replace("/crisis");
  }

  const role = call.callerPick === OTHER ? w.callerOther : (callers.find((c) => c.id === call.callerPick)?.role ?? w.callerUnknown);
  const going = call.followUp === "visit" ? (staff.find((s) => s.id === call.doer)?.name ?? null) : null;
  const endLabel = over ? w.next : w.endCall;
  const problem = error ?? (minutes === null ? w.wholeMinutes : missing.length ? w.stillNeeded(missing.map((k) => w.missing[k])) : null);
  const alarm = problem !== null && (asked > 0 || error !== null);

  return (
    <>
      {/* With the call kept on the device, leaving is safe. Without that, or with no signal to come back on, it asks first. */}
      <LeaveQuestion w={after ? { ...fw, leaveTitle: w.leaveUnsaved.title, stay: w.leaveUnsaved.stay } : fw} keep={keep} active={keep === "screen" || offline} onLeave={(href) => router.push(href)} />
      <div className="sticky top-0 z-20 shrink-0">
        <CallBand
          initials={person.initials}
          caller={role}
          seconds={callSeconds(call, now)}
          running={running}
          after={after}
          keep={keep === "screen" ? "screen" : kept ? "saved" : "saving"}
          offline={offline}
          onSend={() => setSending(true)}
          onEnd={() => go("after")}
          onBack={() => go("call")}
          endLabel={endLabel}
        />
        {!after && <DangerStrip call={call} set={set} />}
      </div>

      <main className={`${PAGE} flex flex-1 flex-col gap-page ${after ? "pb-40 md:pb-28 lg:pb-8" : "pb-28 lg:pb-12"}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col lg:gap-1">
            <Heading ref={heading} tabIndex={-1} level={1} size={4} className={`leading-tight outline-none ${PAGE_TITLE}`}>
              {after ? w.saveTitle : person.name}
            </Heading>
            <p className="text-sm text-secondary lg:text-base">{after ? `${person.name}. ${w.saveText}` : person.uci ? w.uci(person.uci) : w.noUci}</p>
          </div>
          {!after && <Link href="/crisis" className="btn shrink-0">{w.wrongPerson}</Link>}
        </div>

        {after ? (
          <div className="flex flex-col gap-page lg:grid lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:items-start">
            <div className="flex min-w-0 flex-col gap-page">
              {call.leftOpen && (
                <PageNote color="warning" icon={<Clock aria-hidden />}>
                  <AlertDescription>{w.leftOpen}</AlertDescription>
                </PageNote>
              )}
              <SaveFields call={call} set={set} steps={plan?.steps.map((s) => s.title) ?? []} staff={staff} me={me} />
            </div>
            <div className="flex min-w-0 flex-col gap-page">
              <FactsCard key={asked} call={call} set={set} callers={callers} person={person.name} today={started.day} now={now} open={missing.includes("caller") || missing.includes("concerns") || minutes === null || call.leftOpen} />
              <Button className="self-start" onClick={() => setDiscarding(true)}>{w.discard.open}</Button>
            </div>
          </div>
        ) : (
          // A phone reads the steps, the log, who to ring, where they are, then the last calls (order-*). A tablet has the
          // steps on top and two columns under them. From 1024 px the steps and the log are side by side.
          <div className="grid grid-cols-1 gap-page md:grid-cols-2 md:grid-rows-[auto_auto_1fr] md:items-start lg:flex">
            <div className="contents lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-page">
              <div className="order-1 min-w-0 md:col-span-2">{plan ? <StepList call={call} set={set} steps={plan.steps} planId={plan.id} /> : noPlan}</div>
              <div className="order-4 min-w-0 empty:hidden md:col-start-2">{before}</div>
            </div>
            <div className="contents lg:flex lg:w-90 lg:shrink-0 lg:flex-col lg:gap-page xl:w-100">
              <div className="order-2 min-w-0 md:row-span-2">
                <LogCard call={call} set={set} callers={callers} going={going} />
              </div>
              <div className="order-3 flex min-w-0 flex-col gap-page">{help}</div>
            </div>
          </div>
        )}
      </main>

      {after ? (
        <ActionFooter>
          <p role={alarm ? "alert" : "status"} className={`flex items-start gap-2 text-sm ${alarm ? "text-error" : "text-secondary"}`}>
            {alarm && <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />}
            {problem ?? w.readyToSave}
          </p>
          <Button color="primary" size="lg" className="w-full text-base md:w-auto md:px-8" onClick={save} disabled={saving}>
            <Check aria-hidden />
            {saving ? w.saving : w.saveCall}
          </Button>
        </ActionFooter>
      ) : (
        <div className="contents lg:hidden">
          <ActionFooter>
            <div className="flex w-full gap-2 md:w-auto">
              <Button size="lg" className="flex-auto px-2 text-base md:px-5" onClick={() => setSending(true)}>
                <UserPlus aria-hidden className="max-[22rem]:hidden" />
                <span className="sm:hidden">{w.sendShort}</span>
                <span className="max-sm:hidden">{w.sendTitle}</span>
              </Button>
              <Button size="lg" className="flex-auto px-2 text-base md:px-6" onClick={() => go("after")}>
                <PhoneOff aria-hidden className="max-[22rem]:hidden" />
                {endLabel}
              </Button>
            </div>
          </ActionFooter>
        </div>
      )}

      {sending && (
        <SendSheet
          open
          onClose={() => setSending(false)}
          goers={goers}
          staff={staff.filter((s) => s.id !== me)}
          picked={going ? call.doer : ""}
          onSend={(doer) => {
            set({ followUp: "visit", doer });
            setSending(false);
          }}
        />
      )}

      <AlertDialog open={discarding} onOpenChange={setDiscarding}>
        <AlertDialogContent initialFocus={keepIt} className="w-full max-w-[460px]">
          <AlertDialogTitle>{w.discard.ask}</AlertDialogTitle>
          <AlertDialogDescription className="mt-3">{w.discard.text}</AlertDialogDescription>
          <AlertDialogFooter className="mt-5 flex-wrap">
            <Button ref={keepIt} onClick={() => setDiscarding(false)}>{w.discard.keep}</Button>
            <Button color="error" onClick={discard}>{w.discard.discard}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
