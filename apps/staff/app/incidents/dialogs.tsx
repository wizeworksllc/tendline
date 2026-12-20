"use client";

import { useMemo } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { INCIDENT_MAX, SIR_ANSWERS, TASK_MAX, type Incident, type IncidentOptions, type LocalTime } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, DateTextField, FormDialog, MultiSelectField, picked, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { PickField } from "@/app/tasks/dialogs";
import { kindName } from "@/lib/incidents";
import { addAction, editIncident, reportIncident, reviewIncident } from "./actions";

/**
 * QA-01: report an incident, or change a report before it is reviewed. The
 * client and the staff are typed to find; the day and time start as now.
 */
export function IncidentDialog({ incident, options, now, clientId, trigger }: { incident?: Incident; options: IncidentOptions; now: LocalTime; clientId?: string; trigger: React.ReactElement }) {
  const { lang, t: words, terms } = useWords();
  const t = words.quality.incidents;
  const kinds = useMemo(() => {
    const list = options.kinds.some((k) => k.id === incident?.kind.id) || !incident ? options.kinds : [incident.kind, ...options.kinds];
    return Object.fromEntries(list.map((k) => [k.id, kindName(k, lang, terms)]));
  }, [options.kinds, incident, lang, terms]);
  const clients = useMemo(() => options.clients.map((c) => ({ value: c.id, label: `${c.lastName}, ${c.firstName}` })), [options.clients]);
  const people = useMemo(() => Object.fromEntries(options.people.map((p) => [p.id, p.name])), [options.people]);
  // D-102: "Did any of these happen?"; a report from before the question starts with nothing ticked.
  const sir = useMemo(() => ({ ...Object.fromEntries(SIR_ANSWERS.map((a) => [a, terms.sirAnswer[a]])), none: t.sirNone }), [terms, t]);
  const sirWas = incident?.sirAnswers ? (incident.sirAnswers.length ? incident.sirAnswers : ["none"]) : [];
  return (
    <FormDialog
      trigger={trigger}
      title={incident ? t.editTitle : t.reportTitle}
      description={incident ? t.editText : t.reportText}
      action={incident ? editIncident.bind(null, incident.id) : reportIncident}
      submitLabel={incident ? t.save : t.send}
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateTextField label={t.day} name="occurredOn" mode="pick" defaultValue={v?.occurredOn ?? incident?.occurredAt.day ?? now.day} max={now.day} required />
            <TextField label={t.time} name="occurredTime" type="time" defaultValue={v?.occurredTime ?? incident?.occurredAt.time ?? now.time} hint={t.yourTime} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={t.kind} name="kindId" options={kinds} defaultValue={v?.kindId ?? incident?.kind.id ?? options.kinds[0]?.id ?? ""} />
            <TextField label={t.place} name="place" defaultValue={v?.place ?? incident?.place} hint={t.placeHint} required maxLength={INCIDENT_MAX.place} />
          </div>
          <PickField label={t.client} name="clientId" items={clients} value={v?.clientId ?? incident?.client?.id ?? clientId ?? ""} placeholder={t.clientPick} hint={t.clientHint} />
          <MultiSelectField label={t.staffInvolved} name="staffIds" options={people} defaultValue={v ? picked(v.staffIds) : (incident?.staff.map((s) => s.id) ?? [])} placeholder={t.staffPick} />
          <TextAreaField label={t.whatHappened} name="whatHappened" defaultValue={v?.whatHappened ?? incident?.whatHappened} hint={t.whatHint} required maxLength={INCIDENT_MAX.what} rows={5} />
          <TextAreaField label={t.injuries} name="injuries" defaultValue={v?.injuries ?? incident?.injuries} hint={t.injuriesHint} maxLength={INCIDENT_MAX.injuries} rows={2} />
          <CheckboxesField legend={t.sirQuestion} name="sirAnswers" options={sir} checked={v ? picked(v.sirAnswers) : sirWas} />
          <TextAreaField label={t.actionTaken} name="actionTaken" defaultValue={v?.actionTaken ?? incident?.actionTaken} hint={t.actionHint} maxLength={INCIDENT_MAX.actionTaken} rows={2} />
        </>
      )}
    </FormDialog>
  );
}

/** QA-02: reviewed, with a note. */
export function ReviewDialog({ id }: { id: string }) {
  const t = useWords().t.quality.incidents;
  return (
    <FormDialog trigger={<Button color="primary">{t.reviewIt}</Button>} title={t.reviewDialog} description={t.reviewText} action={reviewIncident.bind(null, id)} submitLabel={t.reviewIt}>
      {(v) => <TextAreaField label={t.reviewNote} name="note" defaultValue={v?.note} hint={t.reviewNoteHint} maxLength={INCIDENT_MAX.reviewNote} rows={4} />}
    </FormDialog>
  );
}

/** QA-03: a corrective action: what, who, by when. It becomes that person's task. */
export function ActionDialog({ id, people }: { id: string; people: IncidentOptions["people"] }) {
  const t = useWords().t.quality.incidents;
  const items = useMemo(() => people.map((p) => ({ value: p.id, label: p.name })), [people]);
  return (
    <FormDialog trigger={<Button>{t.addAction}</Button>} title={t.addActionTitle} description={t.addActionText} action={addAction.bind(null, id)} submitLabel={t.addAction}>
      {(v) => (
        <>
          <TextField label={t.actionWhat} name="what" defaultValue={v?.what} required maxLength={TASK_MAX.title} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PickField label={t.actionWho} name="assigneeId" items={items} value={v?.assigneeId ?? ""} placeholder={t.actionWhoPick} required />
            <DateTextField label={t.actionDue} name="dueOn" mode="pick" defaultValue={v?.dueOn} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}
