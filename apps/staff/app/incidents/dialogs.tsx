"use client";

import { useMemo } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { INCIDENT_MAX, TASK_MAX, type IncidentOptions } from "@tendline/contracts";
import { DateTextField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { PickField } from "@/app/tasks/dialogs";
import { addAction, reviewIncident } from "./actions";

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
