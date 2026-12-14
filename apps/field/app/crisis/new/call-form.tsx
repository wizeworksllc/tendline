"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardBody,
  CheckboxGroup,
  CheckboxOption,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  FieldStatus,
  Fieldset,
  FieldsetLegend,
  Filter,
  FilterItem,
  Input,
  NativeSelect,
  Textarea,
} from "@wizeworks/silicaui-react";
import { CRISIS_CONCERNS, CRISIS_OUTCOMES, FOLLOW_UP_KINDS, type CrisisConcern, type CrisisOutcome, type FollowUpKind, type LocalTime, type PhoneCall, type PlanStep } from "@tendline/contracts";
import { crisisFrameWords, type CrisisKeep } from "@tendline/i18n";
import { clockTime, CrisisFrame, useOnline, type TriedSteps } from "@tendline/ui/crisis-frame";
import { CircleAlert } from "@tendline/ui/icons";
import { DateField } from "@tendline/ui/date-field";
import { useWords } from "@/components/lang";
import { crisisDraftId, endCall } from "@/lib/crisis-call";
import { dropDraft, keepDraft, readDraft } from "@/lib/outbox";
import { logCall } from "../actions";

type Missing = "caller" | "concerns" | "situation" | "outcome" | "followUpStaffId";

/** What is typed during the call, kept encrypted on the device every 2 seconds. */
interface Draft {
  when: LocalTime;
  caller: string;
  concerns: CrisisConcern[];
  situation: string;
  actions: string;
  minutes: string;
  outcome: CrisisOutcome | null;
  followUp: FollowUpKind;
  doer: string;
  followUpNote: string;
  tried: TriedSteps;
  /** When the call clock started (ms), so a reopened log keeps counting from the real start. Older drafts have none. */
  openedAt?: number;
}

const typed = (d: Draft) =>
  Boolean(d.caller.trim() || d.concerns.length || d.situation.trim() || d.actions.trim() || d.minutes || d.outcome || d.followUp !== "none" || Object.keys(d.tried).length);

/**
 * CRISIS-02: log the call in under a minute, in crisis mode (components.md,
 * CrisisFrame). The time starts as now and the person who took it is this
 * phone's consultant; only who called, what is happening, what happened and
 * how it ended are needed. A follow-up names who does it (CRISIS-04).
 */
export function CallForm({
  clientId,
  initials,
  me,
  staff,
  now,
  steps,
  stepsTitle,
  intro,
  aside,
  more,
  phoneCall,
}: {
  /** CRISIS-06: the call from the crisis number this log is for. Its time, number and length start the form. */
  phoneCall?: PhoneCall;
  clientId: string;
  /** The client's initials, for the band. */
  initials: string;
  me: string;
  staff: Array<{ id: string; name: string }>;
  now: LocalTime;
  /** The steps of the client's signed plan, pinned beside the form. Empty when there are none. */
  steps: PlanStep[];
  stepsTitle: string | null;
  /** Above the form: who the call is about. */
  intro: React.ReactNode;
  aside?: React.ReactNode;
  more?: React.ReactNode;
}) {
  const router = useRouter();
  const { lang, t: all, terms, f } = useWords();
  const t = all.crisis;
  const cw = crisisFrameWords(lang);
  const [when, setWhen] = useState<LocalTime>(phoneCall?.receivedAt ?? now);
  const [changingTime, setChangingTime] = useState(false);
  const [caller, setCaller] = useState(phoneCall ? f.phone(phoneCall.from) : "");
  const [concerns, setConcerns] = useState<CrisisConcern[]>([]);
  const [situation, setSituation] = useState("");
  const [actions, setActions] = useState("");
  const [minutes, setMinutes] = useState(phoneCall?.seconds ? String(Math.max(1, Math.ceil(phoneCall.seconds / 60))) : "");
  const [outcome, setOutcome] = useState<CrisisOutcome | undefined>();
  const [followUp, setFollowUp] = useState<FollowUpKind>("none");
  const [doer, setDoer] = useState(me);
  const [followUpNote, setFollowUpNote] = useState("");
  const [missing, setMissing] = useState<Set<Missing>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  // A clock from when the form opened: the call is usually still going, so this is its length so far.
  const [opened, setOpened] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - opened) / 1000)), 1000);
    return () => clearInterval(tick);
  }, [opened]);
  const timerMinutes = Math.max(1, Math.ceil(seconds / 60));
  const [tried, setTried] = useState<TriedSteps>({});
  const online = useOnline();
  const [unreachable, setUnreachable] = useState(false);
  const [endedOffline, setEndedOffline] = useState(false);
  const [sending, setSending] = useState(false);

  // CRISIS-02: what is typed is kept on this device, encrypted, every 2 seconds,
  // and put back if the screen opens again for this client before it is sent.
  const draftId = crisisDraftId(clientId);
  const [keep, setKeep] = useState<CrisisKeep>("device");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const ready = useRef(false);
  const ended = useRef(false);
  const lastKept = useRef("");
  const draft: Draft = { when, caller, concerns, situation, actions, minutes, outcome: outcome ?? null, followUp, doer, followUpNote, tried, openedAt: opened };
  const latest = useRef(draft);
  latest.current = draft;

  function fill(d: Draft) {
    setWhen(d.when);
    setCaller(d.caller);
    setConcerns(d.concerns);
    setSituation(d.situation);
    setActions(d.actions);
    setMinutes(d.minutes);
    setOutcome(d.outcome ?? undefined);
    setFollowUp(d.followUp);
    setDoer(d.doer);
    setFollowUpNote(d.followUpNote);
    setTried(d.tried);
    setOpened(d.openedAt ?? Date.now());
  }

  // Storage turned off or full: the band says the call is only on this screen.
  const screenOnly = () => setKeep("screen");

  useEffect(() => {
    readDraft<Draft>(draftId).then((d) => {
      if (d) {
        fill(d.value);
        lastKept.current = JSON.stringify(d.value);
        setRestoredAt(d.at);
        setSavedAt(d.at);
      }
      ready.current = true;
    }, screenOnly);
  }, [draftId]);

  useEffect(() => {
    if (keep !== "device") return;
    const id = setInterval(() => {
      const d = latest.current;
      const json = JSON.stringify(d);
      if (!ready.current || ended.current || json === lastKept.current || !typed(d)) return;
      lastKept.current = json;
      keepDraft(draftId, d).then(() => setSavedAt(Date.now()), screenOnly);
    }, 2000);
    return () => clearInterval(id);
  }, [keep, draftId]);

  async function startOver() {
    await dropDraft(draftId);
    lastKept.current = "";
    setRestoredAt(null);
    setSavedAt(null);
    fill({ when: now, caller: "", concerns: [], situation: "", actions: "", minutes: "", outcome: null, followUp: "none", doer: me, followUpNote: "", tried: {} });
  }

  // "Send a consultant": the follow-up, set to a visit, with who visits to choose.
  useEffect(() => {
    if (!sending) return;
    const who = document.querySelector<HTMLElement>("#call-followUpStaffId select");
    who?.scrollIntoView({ behavior: "smooth", block: "center" });
    who?.focus({ preventScroll: true });
    setSending(false);
  }, [sending]);

  const clear = (k: Missing) => setMissing((m) => (m.has(k) ? new Set([...m].filter((x) => x !== k)) : m));

  async function save() {
    const empty = new Set<Missing>();
    if (!caller.trim()) empty.add("caller");
    if (!concerns.length) empty.add("concerns");
    if (!situation.trim()) empty.add("situation");
    if (!outcome) empty.add("outcome");
    if (followUp !== "none" && !doer) empty.add("followUpStaffId");
    if (minutes && !/^\d{1,3}$/.test(minutes)) {
      setError(t.wholeMinutes);
      return;
    }
    setMissing(empty);
    if (empty.size) {
      form.current?.querySelector(`#call-${[...empty][0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setError(null);
    setSaving(true);
    const ending = await endCall(
      () =>
        logCall({
          ...(phoneCall ? { phoneCallId: phoneCall.id } : {}),
          clientId,
          takenBy: me,
          receivedAt: when,
          minutes: minutes ? Number(minutes) : null,
          caller: caller.trim(),
          concerns: CRISIS_CONCERNS.filter((k) => concerns.includes(k)),
          stepsUsed: steps.map((s) => s.title).filter((x) => x in tried),
          situation: situation.trim(),
          actions: actions.trim(),
          outcome: outcome!,
          followUp,
          followUpStaffId: followUp === "none" ? null : doer,
          followUpNote: followUp === "none" ? "" : followUpNote.trim(),
        }),
      online,
    );
    setUnreachable(!ending.sent);
    setEndedOffline(!ending.sent);
    if (!ending.sent || ending.result.error !== null) {
      if (ending.sent) setError(ending.result.error);
      setSaving(false);
      return;
    }
    ended.current = true;
    await dropDraft(draftId);
    router.replace("/crisis?saved=1");
  }

  return (
    <CrisisFrame
      lang={lang}
      startedAt={opened}
      endedSeconds={phoneCall?.seconds ?? null}
      initials={initials}
      caller={caller}
      keep={keep}
      savedAt={savedAt}
      offline={!online || unreachable}
      stepsTitle={stepsTitle ?? cw.steps}
      steps={steps}
      tried={tried}
      onTry={(title, on) =>
        setTried((x) => {
          const next = { ...x };
          if (on) next[title] = Date.now();
          else delete next[title];
          return next;
        })
      }
      onEndCall={save}
      ending={saving}
      onSendConsultant={() => {
        setFollowUp("visit");
        setSending(true);
      }}
      bleed="-mx-4 px-4 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10"
      onLeave={(href) => router.push(href)}
      aside={aside}
      more={more}
    >
      <div ref={form} className="@container flex flex-col gap-5">
        {intro}
        {restoredAt && (
          <Alert color="info" variant="soft" className="flex-wrap">
            <AlertDescription>{cw.restored(clockTime(restoredAt, lang))}</AlertDescription>
            <Button className="min-h-11" onClick={startOver}>{t.clearForm}</Button>
          </Alert>
        )}
        <Card>
          <CardBody className="gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <span className="text-sm text-secondary">{t.callStarted}</span>
                <span className="font-mono text-lg tabular-nums">
                  {when.day === now.day ? f.clock(when.time) : `${f.label(f.shortDay(when.day))}, ${f.clock(when.time)}`}
                </span>
              </div>
              <Button onClick={() => setChangingTime((x) => !x)} aria-expanded={changingTime} className="min-h-11">
                {changingTime ? t.done : t.change}
              </Button>
            </div>
            {changingTime && (
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel id="call-day-label">{t.date}</FieldLabel>
                  <DateField mode="type" lang={lang} labelledBy="call-day-label" max={now.day} value={when.day} onValueChange={(day) => day && setWhen((w) => ({ ...w, day }))} />
                </Field>
                <Field>
                  <FieldLabel>{t.time}</FieldLabel>
                  <FieldControl render={<Input type="time" />} value={when.time} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhen((w) => ({ ...w, time: e.target.value }))} />
                  <FieldDescription>{t.yourTime}</FieldDescription>
                </Field>
              </div>
            )}
          </CardBody>
        </Card>

        <Field id="call-caller" className="scroll-mt-20">
          <FieldLabel className="font-semibold">{t.whoCalled}</FieldLabel>
          <FieldControl
            render={<Input maxLength={120} autoComplete="off" />}
            value={caller}
            aria-invalid={missing.has("caller") || undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setCaller(e.target.value);
              clear("caller");
            }}
          />
          {missing.has("caller") ? <FieldStatus status="error" attached={false}>{t.needed}</FieldStatus> : <FieldDescription>{t.whoCalledHint}</FieldDescription>}
        </Field>

        <Fieldset id="call-concerns" className="scroll-mt-20 gap-1">
          <FieldsetLegend>{t.whatsHappening}</FieldsetLegend>
          <CheckboxGroup
            value={concerns}
            onValueChange={(v) => {
              setConcerns(v as CrisisConcern[]);
              clear("concerns");
            }}
            aria-invalid={missing.has("concerns") || undefined}
            color="primary"
            className="gap-0 @md:grid @md:grid-cols-2"
          >
            {CRISIS_CONCERNS.map((k) => (
              <CheckboxOption key={k} value={k} className="min-h-11">
                {terms.crisisConcern[k]}
              </CheckboxOption>
            ))}
          </CheckboxGroup>
          {missing.has("concerns") ? <FieldStatus status="error" attached={false}>{t.needed}</FieldStatus> : <p className="text-sm text-secondary">{t.whatsHappeningHint}</p>}
        </Fieldset>

        <Field id="call-situation" className="scroll-mt-20">
          <FieldLabel className="font-semibold">{t.whatHappened}</FieldLabel>
          <FieldControl
            render={<Textarea rows={3} maxLength={2000} />}
            value={situation}
            aria-invalid={missing.has("situation") || undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setSituation(e.target.value);
              clear("situation");
            }}
          />
          {missing.has("situation") && <FieldStatus status="error" attached={false}>{t.needed}</FieldStatus>}
        </Field>

        <Field>
          <FieldLabel className="font-semibold">
            {t.whatYouDid} <span className="font-normal text-secondary">{t.optional}</span>
          </FieldLabel>
          <FieldControl render={<Textarea rows={3} maxLength={2000} />} value={actions} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setActions(e.target.value)} />
          <FieldDescription>{t.whatYouDidHint}</FieldDescription>
        </Field>

        <Fieldset id="call-outcome" className="scroll-mt-20 gap-2">
          <FieldsetLegend>{t.howEnded}</FieldsetLegend>
          <Filter
            color="primary"
            value={outcome}
            resetLabel={t.clearHowEnded}
            onValueChange={(v) => {
              setOutcome(v as CrisisOutcome | undefined);
              clear("outcome");
            }}
            className="flex-wrap"
          >
            {CRISIS_OUTCOMES.map((o) => (
              <FilterItem key={o} value={o} className="min-h-11 px-4">
                {terms.crisisOutcome[o]}
              </FilterItem>
            ))}
          </Filter>
          {missing.has("outcome") && <FieldStatus status="error" attached={false}>{t.needed}</FieldStatus>}
        </Fieldset>

        <Field>
          <FieldLabel className="font-semibold">
            {t.lengthMinutes} <span className="font-normal text-secondary">{t.optional}</span>
          </FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            <FieldControl render={<Input inputMode="numeric" maxLength={3} className="w-28" />} value={minutes} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMinutes(e.target.value)} />
            {!phoneCall?.seconds && <Button className="min-h-11" onClick={() => setMinutes(String(timerMinutes))}>{t.useTimer(timerMinutes)}</Button>}
          </div>
        </Field>

        <Fieldset className="gap-2">
          <FieldsetLegend>{t.followUp}</FieldsetLegend>
          <Filter color="primary" value={followUp} showReset={false} onValueChange={(v) => setFollowUp((v as FollowUpKind | undefined) ?? "none")} className="flex-wrap">
            {FOLLOW_UP_KINDS.map((k) => (
              <FilterItem key={k} value={k} className="min-h-11 px-4">
                {terms.followUpKind[k]}
              </FilterItem>
            ))}
          </Filter>
          {followUp !== "none" && (
            <div className="mt-2 flex flex-col gap-4">
              <Field id="call-followUpStaffId" className="scroll-mt-20">
                <FieldLabel className="font-semibold">{followUp === "visit" ? t.whoVisits : t.whoDoesIt}</FieldLabel>
                <FieldControl
                  render={
                    <NativeSelect>
                      <option value="">{t.chooseWho}</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.id === me ? t.you(s.name) : s.name}</option>
                      ))}
                    </NativeSelect>
                  }
                  value={doer}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setDoer(e.target.value);
                    clear("followUpStaffId");
                  }}
                />
                {missing.has("followUpStaffId") && <FieldStatus status="error" attached={false}>{t.needed}</FieldStatus>}
              </Field>
              <Field>
                <FieldLabel className="font-semibold">
                  {t.note} <span className="font-normal text-secondary">{t.optional}</span>
                </FieldLabel>
                <FieldControl render={<Input maxLength={500} />} value={followUpNote} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFollowUpNote(e.target.value)} />
                <FieldDescription>{followUp === "visit" ? t.visitNoteHint : t.taskNoteHint}</FieldDescription>
              </Field>
            </div>
          )}
        </Fieldset>

        {/* The call ends here or from the band; the dock stays below, dimmed. */}
        <div className="flex flex-col gap-3 border-t border-base-300 pt-4 md:flex-row md:items-center md:justify-end md:gap-6">
          {(error || endedOffline || missing.size > 0) && (
            <p role="alert" className="flex items-start gap-2 text-sm text-error md:mr-auto">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {error ?? (endedOffline ? cw.endOffline(keep) : t.missingLine([...missing].map((k) => t.missing[k])))}
            </p>
          )}
          <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={save} disabled={saving}>
            {saving ? t.saving : t.saveCall}
          </Button>
        </div>
      </div>
    </CrisisFrame>
  );
}
