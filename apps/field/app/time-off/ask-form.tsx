"use client";

import { useActionState, useId, useState } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Input, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { TIME_NOTE_MAX, type TimeOffKind } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { DateField } from "@tendline/ui/date-field";
import { useWords } from "@/components/lang";
import { askTimeOff } from "./actions";

/** PTO-01: ask for whole days, or part of one day, on the agency's clock. The form clears once sent. */
export function AskForm({ kinds, today, zone }: { kinds: TimeOffKind[]; today: string; zone: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  const id = useId();
  const [state, send, pending] = useActionState(guardAction(askTimeOff), null);
  const v = state?.values;
  const [part, setPart] = useState(v?.part === "part");
  return (
    <form key={state?.sent ?? 0} action={send} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-kind`}>{w.kind}</Label>
        <NativeSelect id={`${id}-kind`} name="kindId" defaultValue={v?.kindId ?? kinds[0]?.id} required>
          {kinds.map((k) => (
            <option key={k.id} value={k.id}>{timeOffKindName(k, lang)}</option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-part`}>{w.partDay}</Label>
        <NativeSelect id={`${id}-part`} name="part" defaultValue={part ? "part" : "whole"} onChange={(e) => setPart(e.target.value === "part")} aria-describedby={part ? `${id}-part-hint` : undefined}>
          <option value="whole">{w.wholeDays}</option>
          <option value="part">{w.partDay}</option>
        </NativeSelect>
        {part && <p id={`${id}-part-hint`} className="text-sm text-secondary">{w.partHint(zone)}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel id={`${id}-first`}>{part ? w.day : w.firstDay}</FieldLabel>
          <DateField mode="pick" lang={lang} name="firstDay" labelledBy={`${id}-first`} defaultValue={v?.firstDay ?? today} required />
        </Field>
        {part ? (
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel>{w.from}</FieldLabel>
              <FieldControl render={<Input type="time" />} name="start" defaultValue={v?.start ?? "13:00"} required />
            </Field>
            <Field>
              <FieldLabel>{w.to}</FieldLabel>
              <FieldControl render={<Input type="time" />} name="end" defaultValue={v?.end ?? "17:00"} required />
            </Field>
          </div>
        ) : (
          <Field>
            <FieldLabel id={`${id}-last`}>{w.lastDay}</FieldLabel>
            <DateField mode="pick" lang={lang} name="lastDay" labelledBy={`${id}-last`} defaultValue={v?.lastDay ?? v?.firstDay ?? today} required />
          </Field>
        )}
      </div>
      <Field>
        <FieldLabel>{w.note}</FieldLabel>
        <FieldControl render={<Textarea rows={3} />} name="note" maxLength={TIME_NOTE_MAX} defaultValue={v?.note ?? ""} />
        <FieldDescription>{w.noteHint}</FieldDescription>
      </Field>
      {state?.error && (
        <Alert color="error" variant="soft" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" color="primary" size="lg" disabled={pending} className="w-full md:w-auto md:self-start md:px-8">
        {w.send}
      </Button>
    </form>
  );
}
