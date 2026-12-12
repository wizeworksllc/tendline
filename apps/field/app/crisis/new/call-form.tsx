"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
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
import { CRISIS_CONCERNS, CRISIS_OUTCOMES, FOLLOW_UP_KINDS, type CrisisConcern, type CrisisOutcome, type FollowUpKind, type LocalTime } from "@tendline/contracts";
import { CircleAlert } from "@tendline/ui/icons";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { logCall } from "../actions";

type Missing = "caller" | "concerns" | "situation" | "outcome" | "followUpStaffId";

/**
 * CRISIS-02: log the call in under a minute. The time starts as now and the
 * person who took it is this phone's consultant; only who called, what is
 * happening, what happened and how it ended are needed. A follow-up names who does it (CRISIS-04).
 */
export function CallForm({ clientId, me, staff, now }: { clientId: string; me: string; staff: Array<{ id: string; name: string }>; now: LocalTime }) {
  const router = useRouter();
  const { t: all, terms, f } = useWords();
  const t = all.crisis;
  const [when, setWhen] = useState<LocalTime>(now);
  const [changingTime, setChangingTime] = useState(false);
  const [caller, setCaller] = useState("");
  const [concerns, setConcerns] = useState<CrisisConcern[]>([]);
  const [situation, setSituation] = useState("");
  const [actions, setActions] = useState("");
  const [minutes, setMinutes] = useState("");
  const [outcome, setOutcome] = useState<CrisisOutcome | undefined>();
  const [followUp, setFollowUp] = useState<FollowUpKind>("none");
  const [doer, setDoer] = useState(me);
  const [followUpNote, setFollowUpNote] = useState("");
  const [missing, setMissing] = useState<Set<Missing>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  // A clock from when the form opened: the call is usually still going, so this is its length so far.
  const [opened] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - opened) / 1000)), 1000);
    return () => clearInterval(tick);
  }, [opened]);
  const timerMinutes = Math.max(1, Math.ceil(seconds / 60));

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
    const result = await logCall({
      clientId,
      takenBy: me,
      receivedAt: when,
      minutes: minutes ? Number(minutes) : null,
      caller: caller.trim(),
      concerns: CRISIS_CONCERNS.filter((k) => concerns.includes(k)),
      situation: situation.trim(),
      actions: actions.trim(),
      outcome: outcome!,
      followUp,
      followUpStaffId: followUp === "none" ? null : doer,
      followUpNote: followUp === "none" ? "" : followUpNote.trim(),
    });
    if (result.error !== null) {
      setError(result.error);
      setSaving(false);
      return;
    }
    router.replace("/crisis?saved=1");
  }

  return (
    <>
      <div ref={form} className="@container flex flex-col gap-5">
        <Card>
          <CardBody className="gap-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <span className="text-sm text-base-content/70">{t.callStarted}</span>
                <span className="font-mono text-lg tabular-nums">
                  {when.day === now.day ? f.clock(when.time) : `${f.label(f.shortDay(when.day))}, ${f.clock(when.time)}`}
                </span>
                <span className="text-sm text-base-content/70">
                  {t.onThisCall} <span className="font-mono tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
                </span>
              </div>
              <Button onClick={() => setChangingTime((x) => !x)} aria-expanded={changingTime} className="min-h-11">
                {changingTime ? t.done : t.change}
              </Button>
            </div>
            {changingTime && (
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel>{t.date}</FieldLabel>
                  <FieldControl render={<Input type="date" max={now.day} />} value={when.day} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhen((w) => ({ ...w, day: e.target.value }))} />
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
          {missing.has("concerns") ? <FieldStatus status="error" attached={false}>{t.needed}</FieldStatus> : <p className="text-sm text-base-content/70">{t.whatsHappeningHint}</p>}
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
            {t.whatYouDid} <span className="font-normal text-base-content/70">{t.optional}</span>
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
            {t.lengthMinutes} <span className="font-normal text-base-content/70">{t.optional}</span>
          </FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            <FieldControl render={<Input inputMode="numeric" maxLength={3} className="w-28" />} value={minutes} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMinutes(e.target.value)} />
            <Button className="min-h-11" onClick={() => setMinutes(String(timerMinutes))}>{t.useTimer(timerMinutes)}</Button>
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
                  {t.note} <span className="font-normal text-base-content/70">{t.optional}</span>
                </FieldLabel>
                <FieldControl render={<Input maxLength={500} />} value={followUpNote} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFollowUpNote(e.target.value)} />
                <FieldDescription>{followUp === "visit" ? t.visitNoteHint : t.taskNoteHint}</FieldDescription>
              </Field>
            </div>
          )}
        </Fieldset>
      </div>

      <ActionFooter>
        {(error || missing.size > 0) && (
          <p role="alert" className="flex items-start gap-2 text-sm text-error">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error ?? t.missingLine([...missing].map((k) => t.missing[k]))}
          </p>
        )}
        <Button color="primary" size="lg" className="w-full md:w-auto md:px-8" onClick={save} disabled={saving}>
          {saving ? t.saving : t.saveCall}
        </Button>
      </ActionFooter>
    </>
  );
}
