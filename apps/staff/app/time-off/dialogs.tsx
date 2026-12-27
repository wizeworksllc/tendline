"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState, useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { TIME_NOTE_MAX, type TimeOff, type TimeOffKind } from "@tendline/contracts";
import { hoursWords, timeOffKindName } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { ChoiceField, DateTextField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { approveTimeOff, askTimeOff, declineTimeOff, withdrawTimeOff } from "./actions";

/** PTO-01: kind, then whole days (first and last) or part of one day (the day and two times). */
function AskFields({ v, kinds, today, zone }: { v: Record<string, string> | null; kinds: TimeOffKind[]; today: string; zone: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  const [part, setPart] = useState(v?.part === "part");
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <ChoiceField label={w.kind} name="kindId" options={Object.fromEntries(kinds.map((k) => [k.id, timeOffKindName(k, lang)]))} defaultValue={v?.kindId ?? kinds[0]?.id ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <ChoiceField label={w.partDay} name="part" options={{ whole: w.wholeDays, part: w.partDay }} defaultValue={part ? "part" : "whole"} onChange={(x) => setPart(x === "part")} hint={part ? w.partHint(zone) : undefined} />
      </div>
      <DateTextField mode="pick" label={part ? w.day : w.firstDay} name="firstDay" defaultValue={v?.firstDay ?? today} required />
      {part ? (
        <div className="grid grid-cols-2 gap-4">
          <TextField label={w.from} name="start" type="time" defaultValue={v?.start ?? "13:00"} required />
          <TextField label={w.to} name="end" type="time" defaultValue={v?.end ?? "17:00"} required />
        </div>
      ) : (
        <DateTextField mode="pick" label={w.lastDay} name="lastDay" defaultValue={v?.lastDay ?? v?.firstDay ?? today} required />
      )}
      <div className="sm:col-span-2">
        <TextAreaField label={w.note} name="note" defaultValue={v?.note ?? ""} maxLength={TIME_NOTE_MAX} hint={w.noteHint} rows={3} />
      </div>
    </div>
  );
}

export function AskTimeOffDialog({ kinds, today, zone }: { kinds: TimeOffKind[]; today: string; zone: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  return (
    <FormDialog trigger={<Button>{w.ask}</Button>} title={w.askTitle} description={w.askText} action={askTimeOff} submitLabel={w.send}>
      {(v) => <AskFields v={v} kinds={kinds} today={today} zone={zone} />}
    </FormDialog>
  );
}

/** PTO-01: take a request back; it lists what that does before it does it. */
export function WithdrawTimeOffButton({ request, what }: { request: TimeOff; what: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button size="sm" className="max-sm:min-h-11" onClick={open}>
          {w.withdraw}
        </Button>
      )}
      title={w.withdrawTitle}
      lines={[{ tone: "main", result: w.withdrawResult, detail: w.withdrawDetail(what) }]}
      confirmLabel={w.withdraw}
      pendingLabel={w.withdrawing}
      cancelLabel={w.keep}
      run={() => withdrawTimeOff(request.id)}
    />
  );
}

/** PTO-02: one press approves; the person gets a notice. */
export function ApproveTimeOffButton({ id }: { id: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  const [state, action, pending] = useActionState(guardAction(approveTimeOff.bind(null, id)), initialFormState);
  return (
    <form action={action} className="contents">
      <Button type="submit" size="sm" color="primary" loading={pending} className="max-sm:min-h-11">{w.approve}</Button>
      {state.error && <PageNote role="alert" color="error" className="basis-full">{state.error}</PageNote>}
    </form>
  );
}

/** PTO-02: decline with the reason. */
export function DeclineTimeOffDialog({ request }: { request: TimeOff }) {
  const { lang } = useWords();
  const w = hoursWords(lang).off;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.decline}</Button>}
      title={w.declineTitle(request.staff.name)}
      description={w.declineText}
      action={declineTimeOff.bind(null, request.id)}
      submitLabel={w.decline}
    >
      {(v) => <TextAreaField label={w.reason} name="note" defaultValue={v?.note} maxLength={TIME_NOTE_MAX} required />}
    </FormDialog>
  );
}
