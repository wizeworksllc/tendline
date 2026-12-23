"use client";

import { useMemo } from "react";
import { INCIDENT_MAX, SIR_ANSWERS, type Incident, type IncidentOptions, type LocalTime } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, DateTextField, MultiSelectField, picked, TextAreaField, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { PickField } from "@/app/tasks/dialogs";
import { kindName } from "@/lib/incidents";
import { editIncident, reportIncident } from "./actions";

/**
 * QA-01 (D-131): report an incident, or change a report before it is reviewed. Ten fields, so a form page.
 * The individual and the staff are typed to find; the day and time start as now. A new report opens on its
 * own page once sent.
 */
export function IncidentForm({ incident, options, now, clientId, back }: { incident?: Incident; options: IncidentOptions; now: LocalTime; clientId?: string; back: string }) {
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
    <PageForm
      action={incident ? editIncident.bind(null, incident.id) : reportIncident}
      submitLabel={incident ? t.save : t.send}
      cancelHref={back}
      done={incident ? `/incidents/${incident.id}` : back}
    >
      {(v) => (
        <>
          <FormSection id="incident-when" title={t.whenSection}>
            <FieldPair>
              <DateTextField label={t.day} name="occurredOn" mode="pick" defaultValue={v?.occurredOn ?? incident?.occurredAt.day ?? now.day} max={now.day} required />
              <TextField label={t.time} name="occurredTime" type="time" defaultValue={v?.occurredTime ?? incident?.occurredAt.time ?? now.time} hint={t.yourTime} required />
            </FieldPair>
            <FieldPair>
              <ChoiceField label={t.kind} name="kindId" options={kinds} defaultValue={v?.kindId ?? incident?.kind.id ?? options.kinds[0]?.id ?? ""} />
              <TextField label={t.place} name="place" defaultValue={v?.place ?? incident?.place} hint={t.placeHint} required maxLength={INCIDENT_MAX.place} />
            </FieldPair>
          </FormSection>
          <FormSection id="incident-who" title={t.whoSection}>
            <PickField label={t.client} name="clientId" items={clients} value={v?.clientId ?? incident?.client?.id ?? clientId ?? ""} placeholder={t.clientPick} hint={t.clientHint} />
            <MultiSelectField label={t.staffInvolved} name="staffIds" options={people} defaultValue={v ? picked(v.staffIds) : (incident?.staff.map((s) => s.id) ?? [])} placeholder={t.staffPick} />
          </FormSection>
          <FormSection id="incident-what" title={t.whatSection}>
            <TextAreaField label={t.whatHappened} name="whatHappened" defaultValue={v?.whatHappened ?? incident?.whatHappened} hint={t.whatHint} required maxLength={INCIDENT_MAX.what} rows={5} />
            <TextAreaField label={t.injuries} name="injuries" defaultValue={v?.injuries ?? incident?.injuries} hint={t.injuriesHint} maxLength={INCIDENT_MAX.injuries} rows={2} />
            <CheckboxesField legend={t.sirQuestion} name="sirAnswers" options={sir} checked={v ? picked(v.sirAnswers) : sirWas} />
            <TextAreaField label={t.actionTaken} name="actionTaken" defaultValue={v?.actionTaken ?? incident?.actionTaken} hint={t.actionHint} maxLength={INCIDENT_MAX.actionTaken} rows={2} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}
