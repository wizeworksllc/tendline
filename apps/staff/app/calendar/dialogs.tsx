"use client";

// CONTENT-09: the office adds an event, or changes or removes one.
import { Button } from "@wizeworks/silicaui-react";
import { STAFF_ROLES, type CompanyEvent } from "@tendline/contracts";
import { CheckboxesField, DateTextField, FormDialog, TextField, picked } from "@/components/form-dialog";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { removeEvent, saveEvent } from "./actions";

export function EventDialog({ event, day }: { event?: CompanyEvent; day?: string }) {
  const { t, terms } = useWords();
  const w = t.calendar;
  const roles = Object.fromEntries(STAFF_ROLES.map((r) => [r, terms.staffRole[r]]));
  return (
    <FormDialog
      trigger={event ? <Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button> : <Button>{w.add}</Button>}
      title={event ? w.editTitle : w.addTitle}
      action={saveEvent.bind(null, event?.id ?? null)}
      submitLabel={event ? w.save : w.add}
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={w.titleEn} name="title" defaultValue={v?.title ?? event?.title} maxLength={120} required />
            <TextField label={w.titleEs} name="titleEs" defaultValue={v?.titleEs ?? event?.titleEs} maxLength={120} />
          </div>
          <DateTextField label={w.day} name="day" mode="pick" defaultValue={v?.day ?? event?.day ?? day} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={w.starts} name="startsAt" type="time" defaultValue={v?.startsAt ?? event?.startsAt} hint={w.timeHint} />
            <TextField label={w.ends} name="endsAt" type="time" defaultValue={v?.endsAt ?? event?.endsAt} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={w.placeEn} name="place" defaultValue={v?.place ?? event?.place} maxLength={200} />
            <TextField label={w.placeEs} name="placeEs" defaultValue={v?.placeEs ?? event?.placeEs} maxLength={200} hint={w.spanishHint} />
          </div>
          <CheckboxesField legend={w.who} name="forRoles" options={roles} checked={v ? picked(v.forRoles) : (event?.forRoles ?? [])} />
          <p className="text-sm text-secondary">{w.whoHint}</p>
        </>
      )}
    </FormDialog>
  );
}

export function RemoveEventButton({ event, title }: { event: CompanyEvent; title: string }) {
  const { t } = useWords();
  const w = t.calendar;
  return (
    <ConfirmButton
      trigger={(open) => <Button size="sm" className="max-sm:min-h-11" onClick={open}>{t.common.remove}</Button>}
      title={w.removeTitle(title)}
      lines={[{ tone: "main", result: w.removeResult, detail: w.removeDetail }]}
      confirmLabel={w.removeConfirm}
      pendingLabel={w.removing}
      cancelLabel={w.removeKeep}
      run={() => removeEvent(event.id)}
    />
  );
}
