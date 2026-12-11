"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { Alert, Button, Fieldset, FieldsetLegend, Label, NativeSelect, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { CRISIS_CONCERNS, CRISIS_OUTCOMES, FOLLOW_UP_KINDS, type FollowUpKind, type LocalTime } from "@tendline/contracts";
import { CheckboxesField, picked, TextAreaField, TextField } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { words } from "@/lib/words";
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
}: {
  clientId: string;
  staff: Array<{ id: string; name: string }>;
  onCall: string | null;
  now: LocalTime;
}) {
  const [state, action, pending] = useActionState(logCall, initialFormState);
  const v = state.values;
  const [followUp, setFollowUp] = useState<FollowUpKind>((v?.followUp as FollowUpKind | undefined) ?? "none");
  const takerId = useId();
  const doerId = useId();
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="clientId" value={clientId} />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem]">
        <TextField label="Date" name="day" type="date" defaultValue={v?.day ?? now.day} required />
        <TextField label="Time" name="time" type="time" defaultValue={v?.time ?? now.time} hint="Your time" required />
        <TextField label="Length, minutes" name="minutes" inputMode="numeric" defaultValue={v?.minutes ?? ""} maxLength={3} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Caller" name="caller" defaultValue={v?.caller ?? ""} hint="Who called: mother, group home staff." maxLength={120} required />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={takerId}>Taken by</Label>
          <NativeSelect key={v?.takenBy ?? onCall ?? ""} id={takerId} name="takenBy" defaultValue={v?.takenBy ?? onCall ?? ""} required>
            <option value="">Choose who answered</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <CheckboxesField legend="What’s happening" name="concerns" options={Object.fromEntries(CRISIS_CONCERNS.map((k) => [k, words.crisisConcern[k]]))} checked={picked(v?.concerns)} />
      <TextAreaField label="What happened" name="situation" defaultValue={v?.situation} maxLength={2000} rows={3} required />
      <TextAreaField label="What you did" name="actions" defaultValue={v?.actions} maxLength={2000} rows={3} hint="The plan steps you used, and what you told the caller." />

      <Fieldset>
        <FieldsetLegend>Outcome</FieldsetLegend>
        <RadioGroup name="outcome" defaultValue={v?.outcome ?? "calmed"} color="primary" className="grid gap-2 sm:grid-cols-2">
          {CRISIS_OUTCOMES.map((o) => (
            <RadioOption key={o} value={o}>{words.crisisOutcome[o]}</RadioOption>
          ))}
        </RadioGroup>
      </Fieldset>

      <Fieldset>
        <FieldsetLegend>Follow-up</FieldsetLegend>
        <RadioGroup name="followUp" value={followUp} onValueChange={(x) => setFollowUp(x as FollowUpKind)} orientation="horizontal" color="primary">
          {FOLLOW_UP_KINDS.map((k) => (
            <RadioOption key={k} value={k}>{words.followUpKind[k]}</RadioOption>
          ))}
        </RadioGroup>
        {followUp !== "none" && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={doerId}>{followUp === "visit" ? "Who visits" : "Who does it"}</Label>
              <NativeSelect key={v?.followUpStaffId ?? ""} id={doerId} name="followUpStaffId" defaultValue={v?.followUpStaffId ?? ""} required>
                <option value="">Choose who</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </NativeSelect>
            </div>
            <TextField
              label="Note"
              name="followUpNote"
              defaultValue={v?.followUpNote ?? ""}
              hint={followUp === "visit" ? "When, and what to look at." : "What to do."}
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
      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/crisis" className="btn btn-ghost">Cancel</Link>
        <Button type="submit" color="primary" loading={pending}>Save call</Button>
      </div>
    </form>
  );
}
