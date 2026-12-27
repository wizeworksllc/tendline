"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useActionState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { Check, Plus, Undo2 } from "@tendline/ui/icons";
import { TIME_NOTE_MAX, type TimeEntry, type TimeKind } from "@tendline/contracts";
import { hoursWords, timeKindName } from "@tendline/i18n";
import { guardAction } from "@tendline/ui/app-updated";
import { ChoiceField, DateTextField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { initialFormState } from "@/lib/form-state";
import { approveTime, editTime, logTime, removeTime, sendBackTime } from "./actions";

type Clients = Array<{ id: string; name: string }>;

/** TIME-01: what an entry is, when, and what it was for. Times are on the reader's clock (D-26). */
function EntryFields({ v, kinds, clients, entry, today }: { v: Record<string, string> | null; kinds: TimeKind[]; clients: Clients; entry?: TimeEntry; today: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  // A kind switched off after the entry was logged still shows for that entry.
  const choices = entry && !kinds.some((k) => k.id === entry.kind.id) ? [...kinds, entry.kind] : kinds;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <ChoiceField
          label={w.kind}
          name="kindId"
          options={Object.fromEntries(choices.map((k) => [k.id, timeKindName(k, lang)]))}
          defaultValue={v?.kindId ?? entry?.kind.id ?? choices[0]?.id ?? ""}
        />
      </div>
      {(clients.length > 0 || entry?.client) && (
        <div className="sm:col-span-2">
          <ChoiceField
            label={w.client}
            name="clientId"
            options={{ "": w.noClient, ...Object.fromEntries((entry?.client && !clients.some((c) => c.id === entry.client!.id) ? [...clients, entry.client] : clients).map((c) => [c.id, c.name])) }}
            defaultValue={v?.clientId ?? entry?.client?.id ?? ""}
            hint={w.clientHint}
          />
        </div>
      )}
      <DateTextField mode="pick" label={w.day} name="day" defaultValue={v?.day ?? entry?.day ?? today} max={today} required />
      <div className="grid grid-cols-2 gap-4">
        <TextField label={w.start} name="start" type="time" defaultValue={v?.start ?? entry?.start ?? "09:00"} required />
        <TextField label={w.end} name="end" type="time" defaultValue={v?.end ?? entry?.end ?? "10:00"} required />
      </div>
      <div className="sm:col-span-2">
        <TextAreaField label={w.note} name="note" defaultValue={v?.note ?? entry?.note ?? ""} maxLength={TIME_NOTE_MAX} hint={w.noteHint} />
      </div>
    </div>
  );
}

/** TIME-01: log time outside visits. */
export function LogTimeDialog({ kinds, clients, today, label }: { kinds: TimeKind[]; clients: Clients; today: string; label?: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  return (
    <FormDialog trigger={<Button>{label ? <Plus aria-hidden /> : null}{label ?? w.log}</Button>} title={w.logTitle} description={w.logText} action={logTime} submitLabel={w.log}>
      {(v) => <EntryFields v={v} kinds={kinds} clients={clients} today={today} />}
    </FormDialog>
  );
}

/** TIME-01, TIME-03: change an entry not yet approved; one sent back says Fix. */
export function EditTimeDialog({ entry, kinds, clients, today }: { entry: TimeEntry; kinds: TimeKind[]; clients: Clients; today: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{entry.status === "sent_back" ? w.fix : w.edit}</Button>}
      title={w.editTitle}
      description={w.editText}
      action={editTime.bind(null, entry.id)}
      submitLabel={w.save}
    >
      {(v) => <EntryFields v={v} kinds={kinds} clients={clients} entry={entry} today={today} />}
    </FormDialog>
  );
}

export function RemoveTimeDialog({ entry, what }: { entry: TimeEntry; what: string }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.remove}</Button>}
      title={w.removeTitle}
      description={w.removeText(what)}
      action={removeTime.bind(null, entry.id)}
      submitLabel={w.removeButton}
      submitColor="error"
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}

/** TIME-03: one press approves. `panel`: the full-size button at the foot of the entry beside the list (D-103). */
export function ApproveTimeButton({ id, panel = false }: { id: string; panel?: boolean }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  const [state, action, pending] = useActionState(guardAction(approveTime.bind(null, id)), initialFormState);
  return (
    <form action={action} className="contents">
      <Button type="submit" size={panel ? undefined : "sm"} color="primary" loading={pending} className={panel ? undefined : "max-sm:min-h-11"}>
        {panel && <Check aria-hidden />}
        {w.approve}
      </Button>
      {state.error && <PageNote role="alert" color="error" className="basis-full">{state.error}</PageNote>}
    </form>
  );
}

/** TIME-03: send it back with what to fix; the person gets a notice. */
export function SendBackTimeDialog({ entry }: { entry: TimeEntry }) {
  const { lang } = useWords();
  const w = hoursWords(lang).time;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.sendBack}</Button>}
      title={w.sendBackTitle(entry.staff.name)}
      description={w.sendBackText}
      action={sendBackTime.bind(null, entry.id)}
      submitLabel={w.sendBack}
    >
      {(v) => <TextAreaField label={w.reason} name="note" defaultValue={v?.note} maxLength={TIME_NOTE_MAX} required />}
    </FormDialog>
  );
}

/** TIME-03 (D-103): from the entry beside the list. Why is required; the person fixes it and it comes back. */
export function SendBackEntryDialog({ entry }: { entry: TimeEntry }) {
  const { lang } = useWords();
  const w = hoursWords(lang);
  const first = entry.staff.name.split(" ")[0] ?? entry.staff.name;
  return (
    <FormDialog
      trigger={
        <Button>
          <Undo2 aria-hidden />
          {w.time.sendBack}
        </Button>
      }
      title={w.time.sendBackTitle(entry.staff.name)}
      action={sendBackTime.bind(null, entry.id)}
      submitLabel={w.time.sendBack}
    >
      {(v) => <TextAreaField label={w.office.why} name="note" defaultValue={v?.note} maxLength={TIME_NOTE_MAX} hint={w.office.sendBackText(first)} required />}
    </FormDialog>
  );
}
