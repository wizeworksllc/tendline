"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { Alert, AlertDescription, Button, Field, FieldControl, FieldDescription, FieldLabel, Input, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { TIME_NOTE_MAX, type TimeEntry, type TimeKind } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { ConsequenceDialog } from "@tendline/ui/consequence-dialog";
import { DateField } from "@tendline/ui/date-field";
import { useWords } from "@/components/lang";
import { removeTime, saveTime } from "./actions";

/** TIME-01: log time outside visits, or fix an entry not yet approved. Times are on this phone's clock (D-26). */
export function TimeForm({ kinds, clients, today, entry }: { kinds: TimeKind[]; clients: Array<{ id: string; name: string }>; today: string; entry?: TimeEntry }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  const id = useId();
  const [state, send, pending] = useActionState(guardAction(saveTime.bind(null, entry?.id ?? null)), null);
  const [asking, setAsking] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, start] = useTransition();
  const v = state?.values;
  const choices = entry && !kinds.some((k) => k.id === entry.kind.id) ? [...kinds, entry.kind] : kinds;
  const error = state?.error;
  return (
    <div className="flex flex-col gap-4">
      <form action={send} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-kind`}>{w.kind}</Label>
          <NativeSelect id={`${id}-kind`} name="kindId" defaultValue={v?.kindId ?? entry?.kind.id ?? choices[0]?.id} required>
            {choices.map((k) => (
              <option key={k.id} value={k.id}>{timeKindName(k, lang)}</option>
            ))}
          </NativeSelect>
        </div>
        {(clients.length > 0 || entry?.client) && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-client`}>{w.client}</Label>
            <NativeSelect id={`${id}-client`} name="clientId" defaultValue={v?.clientId ?? entry?.client?.id ?? ""} aria-describedby={`${id}-client-hint`}>
              <option value="">{w.noClient}</option>
              {(entry?.client && !clients.some((c) => c.id === entry.client!.id) ? [...clients, entry.client] : clients).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </NativeSelect>
            <p id={`${id}-client-hint`} className="text-sm text-secondary">{w.clientHint}</p>
          </div>
        )}
        <Field>
          <FieldLabel id={`${id}-day`}>{w.day}</FieldLabel>
          <DateField mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} defaultValue={v?.day ?? entry?.day ?? today} max={today} required />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel>{w.start}</FieldLabel>
            <FieldControl render={<Input type="time" />} name="start" defaultValue={v?.start ?? entry?.start ?? "09:00"} required />
          </Field>
          <Field>
            <FieldLabel>{w.end}</FieldLabel>
            <FieldControl render={<Input type="time" />} name="end" defaultValue={v?.end ?? entry?.end ?? "10:00"} required />
          </Field>
        </div>
        <Field>
          <FieldLabel>{w.note}</FieldLabel>
          <FieldControl render={<Textarea rows={3} />} name="note" maxLength={TIME_NOTE_MAX} defaultValue={v?.note ?? entry?.note ?? ""} />
          <FieldDescription>{w.noteHint}</FieldDescription>
        </Field>
        {error && (
          <Alert color="error" variant="soft" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" color="primary" size="lg" disabled={pending || removing} className="w-full md:w-auto md:self-start md:px-8">
          {entry ? w.save : w.log}
        </Button>
      </form>
      {entry && (
        <>
          <Button type="button" onClick={() => setAsking(true)} disabled={pending} className="w-full max-sm:min-h-11 md:w-auto md:self-start">{w.remove}</Button>
          <ConsequenceDialog
            open={asking}
            onOpenChange={setAsking}
            title={w.removeTitle}
            lines={[{ tone: "main", result: w.removeResult, detail: w.removeText(timeKindName(entry.kind, lang)) }]}
            error={removeError}
            confirmLabel={w.removeButton}
            pendingLabel={w.removing}
            cancelLabel={w.keep}
            loadingLabel={w.removing}
            pending={removing}
            onConfirm={() =>
              start(async () => {
                const out = await removeTime(entry.id);
                setRemoveError(out?.error ?? null);
              })
            }
          />
        </>
      )}
    </div>
  );
}
