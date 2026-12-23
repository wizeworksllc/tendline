"use client";

// CONTENT-09: the office adds an event, or changes or removes one.
import { Button } from "@wizeworks/silicaui-react";
import { STAFF_ROLES, type CompanyEvent } from "@tendline/contracts";
import { CheckboxesField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { FieldPair, FormSection } from "@/components/record-parts";
import { ConfirmButton } from "@/components/confirm-button";
import { useWords } from "@/components/lang";
import { removeEvent, saveEvent } from "./actions";

/**
 * CONTENT-09 (D-131): add an event, or change one. Eight fields, so a form page. `back` is the month's
 * calendar, where Cancel and the save go.
 */
export function EventForm({ event, day, back }: { event?: CompanyEvent; day?: string; back: string }) {
  const { t, terms } = useWords();
  const w = t.calendar;
  const roles = Object.fromEntries(STAFF_ROLES.map((r) => [r, terms.staffRole[r]]));
  return (
    <PageForm action={saveEvent.bind(null, event?.id ?? null)} submitLabel={event ? w.save : w.add} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="event-what" title={w.eventSection} lede={w.spanishHint}>
            <FieldPair>
              <TextField label={w.titleEn} name="title" defaultValue={v?.title ?? event?.title} maxLength={120} required />
              <TextField label={w.titleEs} name="titleEs" defaultValue={v?.titleEs ?? event?.titleEs} maxLength={120} />
            </FieldPair>
            <FieldPair>
              <TextField label={w.placeEn} name="place" defaultValue={v?.place ?? event?.place} maxLength={200} />
              <TextField label={w.placeEs} name="placeEs" defaultValue={v?.placeEs ?? event?.placeEs} maxLength={200} />
            </FieldPair>
          </FormSection>
          <FormSection id="event-when" title={w.whenSection} lede={w.timeHint}>
            <DateTextField label={w.day} name="day" mode="pick" defaultValue={v?.day ?? event?.day ?? day} required />
            <FieldPair>
              <TextField label={w.starts} name="startsAt" type="time" defaultValue={v?.startsAt ?? event?.startsAt} />
              <TextField label={w.ends} name="endsAt" type="time" defaultValue={v?.endsAt ?? event?.endsAt} />
            </FieldPair>
          </FormSection>
          <FormSection id="event-who" title={w.who} lede={w.whoHint}>
            <CheckboxesField legend={t.visits.staff.roles} name="forRoles" options={roles} checked={v ? picked(v.forRoles) : (event?.forRoles ?? [])} />
          </FormSection>
        </>
      )}
    </PageForm>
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
