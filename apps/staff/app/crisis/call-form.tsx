"use client";

import { PageNote } from "@tendline/ui/page-note";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button, Field, Fieldset, FieldsetLegend, Label, NativeSelect, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { CRISIS_CONCERNS, CRISIS_OUTCOMES, FOLLOW_UP_KINDS, LANGUAGES, type FollowUpKind, type LocalTime, type PlanStep } from "@tendline/contracts";
import { crisisFrameWords } from "@tendline/i18n";
import { CrisisFrame, useOnline, type TriedSteps } from "@tendline/ui/crisis-frame";
import { CheckboxesField, FieldErrorsProvider, picked, TextAreaField, DateTextField, TextField } from "@/components/form-dialog";
import { FieldMessage } from "@tendline/ui/field-message";
import { initialFormState } from "@/lib/form-state";
import { useWords } from "@/components/lang";
import { FieldPair, FormActions, FormColumn, FormSection } from "@/components/record-parts";
import { logCall } from "./actions";
import { guardAction } from "@tendline/ui/app-updated";

/**
 * CRISIS-02: one call, in under a minute, in crisis mode (components.md,
 * CrisisFrame). Only who called, what is happening, what happened and how it
 * ended are needed; the time starts as now and the person who took it as
 * whoever is on call. There is no draft on the server, so what is typed stays
 * in this screen's memory and nowhere else until the call is ended: no client
 * details in the browser's storage.
 */
export function CallForm({
  clientId,
  initials,
  staff,
  onCall,
  now,
  steps,
  stepsTitle,
  aside,
  more,
}: {
  clientId: string;
  /** The client's initials, for the band. */
  initials: string;
  staff: Array<{ id: string; name: string }>;
  onCall: string | null;
  now: LocalTime;
  /** CRISIS-02: the client's plan steps, pinned beside the form to tick the ones tried. Empty when the plan has none. */
  steps: PlanStep[];
  stepsTitle: string | null;
  aside?: React.ReactNode;
  more?: React.ReactNode;
}) {
  const [state, action, pending] = useActionState(guardAction(logCall), initialFormState);
  const { lang, t, terms } = useWords();
  const w = t.office.crisis.call;
  const v = state.values;
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [startedAt] = useState(() => Date.now());
  const [caller, setCaller] = useState(v?.caller ?? "");
  // Steps tried before a refused save come back without their time.
  const [tried, setTried] = useState<TriedSteps>(() => Object.fromEntries(picked(v?.stepsUsed).map((x) => [x, null])));
  const online = useOnline();
  const [endedOffline, setEndedOffline] = useState(false);
  const [followUp, setFollowUp] = useState<FollowUpKind>((v?.followUp as FollowUpKind | undefined) ?? "none");
  const [sending, setSending] = useState(false);
  // S26: each missing field's own error, under it. The browser's bubble is off: it opened under the band.
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The field to take the focus once its error is drawn: drawing the error redraws the field, so focus set before it is lost.
  const [focusOn, setFocusOn] = useState<{ name: string } | null>(null);
  useEffect(() => {
    if (!focusOn) return;
    const el = form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(focusOn.name)}"]:not([type="hidden"])`);
    // Centred, so the field is never under the band.
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  }, [focusOn]);
  const clearError = (name: string) => setErrors((x) => { const next = { ...x }; delete next[name]; return next; });
  const takerId = useId();
  const languageId = useId();
  const doerId = useId();

  // "Send a consultant": the follow-up section, set to a visit, with who visits to choose.
  useEffect(() => {
    if (!sending) return;
    const doer = document.getElementById(doerId);
    doer?.scrollIntoView({ behavior: "smooth", block: "center" });
    doer?.focus({ preventScroll: true });
    setSending(false);
  }, [sending, doerId]);

  return (
    <CrisisFrame
      lang={lang}
      startedAt={startedAt}
      initials={initials}
      caller={caller}
      keep="screen"
      savedAt={null}
      offline={!online}
      stepsTitle={stepsTitle ?? crisisFrameWords(lang).steps}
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
      onEndCall={() => form.current?.requestSubmit()}
      ending={pending}
      onSendConsultant={() => {
        setFollowUp("visit");
        setSending(true);
      }}
      bleed="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
      // The app canvas scrolls with 28 px of top padding from lg; the band sits flush with its top edge.
      stick="top-14 lg:-top-7"
      onLeave={(href) => router.push(href)}
      aside={aside}
      more={more}
    >
      <form
        ref={form}
        action={action}
        noValidate
        onSubmit={(e) => {
          const f = e.currentTarget;
          const missing: Record<string, string> = {};
          // At least one "What's happening" box: the server refuses the call without one.
          const noConcern = !new FormData(f).getAll("concerns").length;
          for (const el of Array.from(f.elements)) {
            if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue;
            if (el.name === "concerns" && noConcern) missing.concerns = w.missing.concerns;
            else if (el.name in w.missing && !el.validity.valid) missing[el.name] = w.missing[el.name as keyof typeof w.missing];
          }
          const first = Object.keys(missing)[0];
          if (first) {
            e.preventDefault();
            setErrors(missing);
            setFocusOn({ name: first });
            return;
          }
          // Length left blank: the band's clock, in whole minutes.
          const minutes = f.elements.namedItem("minutes");
          if (minutes instanceof HTMLInputElement && !minutes.value.trim()) minutes.value = String(Math.max(1, Math.ceil((Date.now() - startedAt) / 60_000)));
          // No connection: the call stays on this screen rather than failing half-sent.
          setEndedOffline(!navigator.onLine);
          if (!navigator.onLine) e.preventDefault();
        }}
        onChange={(e) => {
          const el = e.target;
          if (el instanceof HTMLInputElement && el.name === "caller") setCaller(el.value);
          if ((el instanceof HTMLSelectElement || el instanceof HTMLInputElement) && el.name in errors) clearError(el.name);
        }}
      >
        {/* D-131: a form page's one column of sections, the main job at the bottom right. */}
        <FormColumn>
          <FieldErrorsProvider errors={errors} onClear={clearError}>
          <input type="hidden" name="clientId" value={clientId} />
          {steps.filter((x) => x.title in tried).map((x) => (
            <input key={x.title} type="hidden" name="stepsUsed" value={x.title} />
          ))}
          <FormSection id={`${languageId}-call`} title={w.callPart}>
            <FieldPair>
              <DateTextField mode="type" label={w.date} name="day" defaultValue={v?.day ?? now.day} required />
              <TextField label={w.time} name="time" type="time" defaultValue={v?.time ?? now.time} hint={w.yourTime} required />
            </FieldPair>
            <TextField label={w.length} name="minutes" inputMode="numeric" defaultValue={v?.minutes ?? ""} maxLength={3} hint={w.lengthHint} />
            <FieldPair>
              <TextField label={w.caller} name="caller" defaultValue={v?.caller ?? ""} hint={w.callerHint} maxLength={120} required />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={languageId}>{w.callerLanguage}</Label>
                <NativeSelect id={languageId} name="callerLanguage" defaultValue={v?.callerLanguage ?? ""}>
                  <option value="">{w.notNoted}</option>
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>{terms.language[l]}</option>
                  ))}
                </NativeSelect>
              </div>
            </FieldPair>
            <Field {...(errors.takenBy ? { status: "error" as const } : {})}>
              <Label htmlFor={takerId}>{w.takenBy}</Label>
              <NativeSelect key={v?.takenBy ?? onCall ?? ""} id={takerId} name="takenBy" defaultValue={v?.takenBy ?? onCall ?? ""} required>
                <option value="">{w.chooseAnswered}</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </NativeSelect>
              <FieldMessage>{errors.takenBy}</FieldMessage>
            </Field>
          </FormSection>
          <FormSection id={`${languageId}-situation`} title={w.situationPart}>
            <CheckboxesField legend={w.happening} name="concerns" options={Object.fromEntries(CRISIS_CONCERNS.map((k) => [k, terms.crisisConcern[k]]))} checked={picked(v?.concerns)} />
            <TextAreaField label={w.happened} name="situation" defaultValue={v?.situation} maxLength={2000} rows={3} required />
            <TextAreaField label={w.did} name="actions" defaultValue={v?.actions} maxLength={2000} rows={3} hint={w.didHint} />
          </FormSection>
          <FormSection id={`${languageId}-after`} title={w.afterPart}>
            <Fieldset>
              <FieldsetLegend>{w.outcome}</FieldsetLegend>
              <RadioGroup name="outcome" defaultValue={v?.outcome ?? "calmed"} color="primary" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CRISIS_OUTCOMES.map((o) => (
                  <RadioOption key={o} value={o}>{terms.crisisOutcome[o]}</RadioOption>
                ))}
              </RadioGroup>
            </Fieldset>

            <Fieldset className="scroll-mt-40">
              <FieldsetLegend>{w.followUp}</FieldsetLegend>
              <RadioGroup name="followUp" value={followUp} onValueChange={(x) => setFollowUp(x as FollowUpKind)} orientation="horizontal" color="primary">
                {FOLLOW_UP_KINDS.map((k) => (
                  <RadioOption key={k} value={k}>{terms.followUpKind[k]}</RadioOption>
                ))}
              </RadioGroup>
              {followUp !== "none" && (
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field {...(errors.followUpStaffId ? { status: "error" as const } : {})}>
                    <Label htmlFor={doerId}>{followUp === "visit" ? w.whoVisits : w.whoDoes}</Label>
                    <NativeSelect key={v?.followUpStaffId ?? ""} id={doerId} name="followUpStaffId" defaultValue={v?.followUpStaffId ?? ""} required>
                      <option value="">{w.chooseWho}</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </NativeSelect>
                    <FieldMessage>{errors.followUpStaffId}</FieldMessage>
                  </Field>
                  <TextField
                    label={w.note}
                    name="followUpNote"
                    defaultValue={v?.followUpNote ?? ""}
                    hint={followUp === "visit" ? w.visitHint : w.taskHint}
                    maxLength={500}
                  />
                </div>
              )}
            </Fieldset>
          </FormSection>
          </FieldErrorsProvider>
          {(endedOffline || state.error) && (
            <PageNote role="alert" color="error">
              {endedOffline ? crisisFrameWords(lang).endOffline("screen") : state.error}
            </PageNote>
          )}
          <FormActions>
            <Link href="/crisis" className="btn btn-ghost">{t.common.cancel}</Link>
            <Button type="submit" color="primary" loading={pending}>{w.save}</Button>
          </FormActions>
        </FormColumn>
      </form>
    </CrisisFrame>
  );
}
