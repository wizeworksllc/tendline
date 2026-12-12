"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { Alert, Button, Fieldset, FieldsetLegend, Label, NativeSelect, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { CRISIS_CONCERNS, CRISIS_OUTCOMES, FOLLOW_UP_KINDS, LANGUAGES, type FollowUpKind, type LocalTime } from "@tendline/contracts";
import { CheckboxesField, picked, TextAreaField, TextField } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { useWords } from "@/components/lang";
import { logCall } from "./actions";

/**
 * CRISIS-02: one call, in under a minute. Only who called, what is happening,
 * what happened and how it ended are needed; the time starts as now and the person who took it
 * as whoever is on call.
 */
export function CallForm({
  clientId,
  staff,
  onCall,
  now,
  steps,
}: {
  clientId: string;
  staff: Array<{ id: string; name: string }>;
  onCall: string | null;
  now: LocalTime;
  /** CRISIS-02: the titles of the client's plan steps, to tick the ones tried. Empty when the plan has none. */
  steps: string[];
}) {
  const [state, action, pending] = useActionState(logCall, initialFormState);
  const { t, terms } = useWords();
  const w = t.office.crisis.call;
  const v = state.values;
  const [followUp, setFollowUp] = useState<FollowUpKind>((v?.followUp as FollowUpKind | undefined) ?? "none");
  const takerId = useId();
  const languageId = useId();
  const doerId = useId();
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="clientId" value={clientId} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem]">
        <TextField label={w.date} name="day" type="date" defaultValue={v?.day ?? now.day} required />
        <TextField label={w.time} name="time" type="time" defaultValue={v?.time ?? now.time} hint={w.yourTime} required />
        <TextField label={w.length} name="minutes" inputMode="numeric" defaultValue={v?.minutes ?? ""} maxLength={3} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <Label htmlFor={takerId}>{w.takenBy}</Label>
          <NativeSelect key={v?.takenBy ?? onCall ?? ""} id={takerId} name="takenBy" defaultValue={v?.takenBy ?? onCall ?? ""} required>
            <option value="">{w.chooseAnswered}</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <CheckboxesField legend={w.happening} name="concerns" options={Object.fromEntries(CRISIS_CONCERNS.map((k) => [k, terms.crisisConcern[k]]))} checked={picked(v?.concerns)} />
      {steps.length > 0 && (
        <CheckboxesField legend={w.stepsUsed} name="stepsUsed" options={Object.fromEntries(steps.map((x) => [x, x]))} checked={picked(v?.stepsUsed)} />
      )}
      <TextAreaField label={w.happened} name="situation" defaultValue={v?.situation} maxLength={2000} rows={3} required />
      <TextAreaField label={w.did} name="actions" defaultValue={v?.actions} maxLength={2000} rows={3} hint={w.didHint} />

      <Fieldset>
        <FieldsetLegend>{w.outcome}</FieldsetLegend>
        <RadioGroup name="outcome" defaultValue={v?.outcome ?? "calmed"} color="primary" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CRISIS_OUTCOMES.map((o) => (
            <RadioOption key={o} value={o}>{terms.crisisOutcome[o]}</RadioOption>
          ))}
        </RadioGroup>
      </Fieldset>

      <Fieldset>
        <FieldsetLegend>{w.followUp}</FieldsetLegend>
        <RadioGroup name="followUp" value={followUp} onValueChange={(x) => setFollowUp(x as FollowUpKind)} orientation="horizontal" color="primary">
          {FOLLOW_UP_KINDS.map((k) => (
            <RadioOption key={k} value={k}>{terms.followUpKind[k]}</RadioOption>
          ))}
        </RadioGroup>
        {followUp !== "none" && (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={doerId}>{followUp === "visit" ? w.whoVisits : w.whoDoes}</Label>
              <NativeSelect key={v?.followUpStaffId ?? ""} id={doerId} name="followUpStaffId" defaultValue={v?.followUpStaffId ?? ""} required>
                <option value="">{w.chooseWho}</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </NativeSelect>
            </div>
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

      {state.error && (
        <Alert role="alert" color="error" variant="soft">
          {state.error}
        </Alert>
      )}
      {/* On a phone the save button takes the full width, above Cancel, where the thumb is. */}
      <div className="flex flex-wrap justify-end gap-2 max-sm:flex-col-reverse max-sm:*:w-full">
        <Link href="/crisis" className="btn btn-ghost">{t.common.cancel}</Link>
        <Button type="submit" color="primary" loading={pending}>{w.save}</Button>
      </div>
    </form>
  );
}
