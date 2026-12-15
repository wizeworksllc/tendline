"use client";

import { useState, useTransition } from "react";
import { Alert, AlertContent, AlertTitle, Button, Field, FieldControl, FieldDescription, FieldLabel, NativeSelect } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { DateField } from "@tendline/ui/date-field";
import { ActionFooter } from "@/components/action-footer";
import { addShift } from "../actions";
import { guardAppUpdated } from "@tendline/ui/app-updated";

/** PORTAL-04: who, where, which day, and from when to when. */
export function ShiftForm({ lang, people, facilities, day }: { lang: Lang; people: { id: string; name: string }[]; facilities: { id: string; name: string }[]; day: string }) {
  const t = portalWords(lang);
  const [form, setForm] = useState({ personId: people[0]!.id, facilityId: facilities[0]!.id, day, start: "07:00", end: "15:00" });
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function submit() {
    setFailure(null);
    start(async () => {
      let updated = false;
      const message = await addShift(form).catch((e: unknown) => {
        updated = guardAppUpdated(e);
        return null;
      });
      // After a release the page says so and reloads; a redirect means it was added; anything back is why it was not.
      if (!updated) setFailure(message ?? t.shiftFailed);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {failure && (
        <Alert role="alert" color="error" variant="soft">
          <AlertContent>
            <AlertTitle>{failure}</AlertTitle>
          </AlertContent>
        </Alert>
      )}
      <Field>
        <FieldLabel>{t.shiftPerson}</FieldLabel>
        <NativeSelect value={form.personId} onChange={(e) => set("personId")(e.target.value)} className="w-full">
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </NativeSelect>
      </Field>
      {facilities.length > 1 && (
        <Field>
          <FieldLabel>{t.shiftFacility}</FieldLabel>
          <NativeSelect value={form.facilityId} onChange={(e) => set("facilityId")(e.target.value)} className="w-full">
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field>
        <FieldLabel id="shift-day-label">{t.shiftDay}</FieldLabel>
        <DateField mode="pick" lang={lang} labelledBy="shift-day-label" value={form.day} onValueChange={(v) => set("day")(v)} placeholder={t.pickDate} />
      </Field>
      {/* Start and end side by side: two short times fit even on a phone. */}
      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel>{t.shiftStart}</FieldLabel>
          <FieldControl render={<input className="input w-full" />} type="time" value={form.start} onValueChange={(v: string) => set("start")(v)} />
        </Field>
        <Field>
          <FieldLabel>{t.shiftEnd}</FieldLabel>
          <FieldControl render={<input className="input w-full" />} type="time" value={form.end} onValueChange={(v: string) => set("end")(v)} />
          {/* A field's hint must sit inside its Field: outside one, Base UI throws and the whole page fails. */}
          <FieldDescription>{t.shiftEndHint}</FieldDescription>
        </Field>
      </div>
      <ActionFooter inline>
        <Button type="button" color="primary" size="lg" className="w-full md:w-auto md:px-10" loading={pending} onClick={submit}>
          {t.saveShift}
        </Button>
      </ActionFooter>
    </div>
  );
}
