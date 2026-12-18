"use client";

import { Button } from "@wizeworks/silicaui-react";
import { SUPERVISION_KINDS, SUPERVISION_LIMITS, SUPERVISION_MODES, type Supervision, type SupervisionReport } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { Definitions } from "@/components/definitions";
import { ChoiceField, DateTextField, FormDialog, MultiSelectField, picked, TextAreaField, TextField, ViewDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { listName } from "@/lib/clients";
import { changeSupervision, logSupervision, removeSupervision } from "./actions";

type Options = Pick<SupervisionReport, "people" | "supervisors" | "clients" | "today">;

/** SUP-01: the supervision's fields, filled from what was typed last, else the log, else the defaults. */
function SupervisionFields({ v, log, people, supervisors, clients, today }: Options & { v: Record<string, string> | null; log: Supervision | null }) {
  const { t, terms } = useWords();
  const w = t.clinical.supervision;
  const pick = <K extends string>(list: readonly K[], words: Record<K, string>) => Object.fromEntries(list.map((k) => [k, words[k]]));
  // Someone already on the log stays pickable, even if they have since left the team.
  const pickable = [...people, ...(log?.people.filter((p) => !people.some((x) => x.id === p.id)) ?? [])];
  const leaders = log && !supervisors.some((x) => x.id === log.supervisor.id) ? [log.supervisor, ...supervisors] : supervisors;
  const clientList = log?.client && !clients.some((x) => x.id === log.client!.id) ? [log.client, ...clients] : clients;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {leaders.length > 1 && (
        <div className="sm:col-span-2">
          <ChoiceField label={w.ledBy} name="supervisorId" options={Object.fromEntries(leaders.map((x) => [x.id, x.name]))} defaultValue={v?.supervisorId ?? log?.supervisor.id ?? leaders[0]!.id} />
        </div>
      )}
      <div className="sm:col-span-2">
        <MultiSelectField
          label={w.peopleField}
          name="staffIds"
          options={Object.fromEntries(pickable.map((x) => [x.id, x.name]))}
          defaultValue={v ? picked(v.staffIds) : (log?.people.map((p) => p.id) ?? [])}
        />
        <p className="field-description mt-1.5">{w.peopleHint}</p>
      </div>
      <ChoiceField label={w.kind} name="kind" options={pick(SUPERVISION_KINDS, terms.supervisionKind)} defaultValue={v?.kind ?? log?.kind ?? "individual"} />
      <ChoiceField label={w.mode} name="mode" options={pick(SUPERVISION_MODES, terms.supervisionMode)} defaultValue={v?.mode ?? log?.mode ?? "in_person"} />
      <DateTextField label={w.day} name="day" mode="pick" defaultValue={v?.day ?? log?.day ?? today} max={today} required />
      <TextField label={w.minutesField} name="minutes" inputMode="numeric" defaultValue={v?.minutes ?? (log ? String(log.minutes) : "")} hint={w.minutesHint} required />
      <div className="sm:col-span-2">
        <ChoiceField
          label={w.client}
          name="clientId"
          options={{ "": w.noClient, ...Object.fromEntries(clientList.map((c) => [c.id, listName(c)])) }}
          defaultValue={v?.clientId ?? log?.client?.id ?? ""}
        />
      </div>
      <div className="sm:col-span-2">
        <TextAreaField label={w.notes} name="notes" defaultValue={v?.notes ?? log?.notes} maxLength={SUPERVISION_LIMITS.notes} hint={w.notesHint} rows={4} />
      </div>
    </div>
  );
}

/** SUP-01: log a supervision. */
export function LogSupervisionDialog(options: Options) {
  const w = useWords().t.clinical.supervision;
  return (
    <FormDialog trigger={<Button>{w.log}</Button>} title={w.logTitle} description={w.logText} action={logSupervision} submitLabel={w.log}>
      {(v) => <SupervisionFields v={v} log={null} {...options} />}
    </FormDialog>
  );
}

/** SUP-01: one supervision: changed by whoever led it or the office, read by anyone else who sees it. */
export function SupervisionDialog({ log, dayText, ...options }: Options & { log: Supervision; dayText: string }) {
  const { t, terms } = useWords();
  const w = t.clinical.supervision;
  if (log.canChange) {
    return (
      <FormDialog
        trigger={<Button size="sm" aria-label={w.editTitle(dayText)}>{w.edit}</Button>}
        title={w.editTitle(dayText)}
        action={changeSupervision.bind(null, log.id)}
        submitLabel={t.common.save}
      >
        {(v) => <SupervisionFields v={v} log={log} {...options} />}
      </FormDialog>
    );
  }
  return (
    <ViewDialog trigger={<Button size="sm" aria-label={w.editTitle(dayText)}>{w.view}</Button>} title={w.editTitle(dayText)}>
      <Definitions
        rows={[
          [w.ledBy, log.supervisor.name],
          [w.people, log.people.map((p) => p.name).join(", ")],
          [w.minutes, String(log.minutes)],
          [w.how, `${terms.supervisionKind[log.kind]} · ${terms.supervisionMode[log.mode]}`],
          ...(log.client ? [[w.client, listName(log.client)] as [string, string]] : []),
          ...(log.notes ? [[w.notes, log.notes] as [string, string]] : []),
        ]}
      />
    </ViewDialog>
  );
}

/** SUP-01: remove a supervision logged by mistake. */
export function RemoveSupervisionButton({ id, dayText }: { id: string; dayText: string }) {
  const { t } = useWords();
  const w = t.clinical.supervision;
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button size="sm" onClick={open} aria-label={w.removeTitle(dayText)}>
          {w.remove}
        </Button>
      )}
      title={w.removeTitle(dayText)}
      lines={[{ tone: "main", result: w.removed, detail: w.removeLine }]}
      confirmLabel={w.remove}
      pendingLabel={w.removing}
      cancelLabel={t.common.cancel}
      run={() => removeSupervision(id)}
    />
  );
}
