"use client";

import { useActionState, useMemo } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Input, Label, MultiSelect, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { INCIDENT_MAX, type IncidentOptions } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { DateField } from "@tendline/ui/date-field";
import { ActionFooter } from "@/components/action-footer";
import { useWords } from "@/components/lang";
import { OptionalMark } from "@/components/optional-mark";
import { reportIncident } from "../actions";
import { kindName } from "../kind";

/** QA-01: the report, with Send in the footer above the dock, the screen's one action. */
export function ReportForm({ options, clientId }: { options: IncidentOptions; clientId: string }) {
  const { lang, t, terms } = useWords();
  const w = t.incidents;
  const [state, send, pending] = useActionState(guardAction(reportIncident), null);
  const people = useMemo(() => options.people.map((p) => ({ value: p.id, label: p.name })), [options.people]);
  return (
    <form action={send} className="flex flex-1 flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label id="incident-day-label" className="font-semibold">{w.day}</Label>
          <DateField mode="type" lang={lang} name="occurredOn" labelledBy="incident-day-label" max={options.now.day} defaultValue={options.now.day} required />
        </div>
        <Field>
          <FieldLabel className="font-semibold">{w.time}</FieldLabel>
          <FieldControl render={<Input type="time" />} name="occurredTime" defaultValue={options.now.time} required />
        </Field>
      </div>
      <Field>
        <FieldLabel className="font-semibold">{w.kind}</FieldLabel>
        <FieldControl render={<NativeSelect />} name="kindId" defaultValue={options.kinds[0]?.id} required>
          {options.kinds.map((k) => <option key={k.id} value={k.id}>{kindName(k, lang, terms)}</option>)}
        </FieldControl>
      </Field>
      <Field>
        <FieldLabel className="font-semibold">{w.place}</FieldLabel>
        <FieldControl render={<Input maxLength={INCIDENT_MAX.place} />} name="place" required autoComplete="off" />
        <FieldDescription>{w.placeHint}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel className="font-semibold">{w.client} <OptionalMark /></FieldLabel>
        <FieldControl render={<NativeSelect />} name="clientId" defaultValue={clientId}>
          <option value="">{w.noClient}</option>
          {options.clients.map((c) => <option key={c.id} value={c.id}>{`${c.firstName} ${c.lastName.charAt(0)}.`}</option>)}
        </FieldControl>
      </Field>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="incident-staff" className="font-semibold">{w.staff} <OptionalMark /></Label>
        <MultiSelect id="incident-staff" name="staffIds" items={people} color="primary" emptyMessage={w.noMatch} placeholder={w.staffPick} />
      </div>
      <Field>
        <FieldLabel className="font-semibold">{w.whatHappened}</FieldLabel>
        <FieldControl render={<Textarea rows={5} maxLength={INCIDENT_MAX.what} />} name="whatHappened" required />
        <FieldDescription>{w.whatHint}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel className="font-semibold">{w.injuries} <OptionalMark /></FieldLabel>
        <FieldControl render={<Textarea rows={2} maxLength={INCIDENT_MAX.injuries} />} name="injuries" />
        <FieldDescription>{w.injuriesHint}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel className="font-semibold">{w.actionTaken} <OptionalMark /></FieldLabel>
        <FieldControl render={<Textarea rows={2} maxLength={INCIDENT_MAX.actionTaken} />} name="actionTaken" />
        <FieldDescription>{w.actionHint}</FieldDescription>
      </Field>
      <ActionFooter dock>
        {state?.error && (
          <Alert color="error" variant="soft" role="alert" className="py-2">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:px-8">
          {pending ? w.sending : w.send}
        </Button>
      </ActionFooter>
    </form>
  );
}
