"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertContent, AlertTitle, Button, Field, FieldControl, FieldDescription, FieldLabel, NativeSelect, useToast } from "@wizeworks/silicaui-react";
import type { PortalShift } from "@tendline/contracts";
import { portalWords, type Lang } from "@tendline/i18n";
import { DateField } from "@tendline/ui/date-field";
import { ActionFooter } from "@/components/action-footer";
import { addShift, changeShift, type ShiftResult } from "../actions";
import { guardAppUpdated } from "@tendline/ui/app-updated";

/** PORTAL-04: who, where, which day, and from when to when. With `shift` it changes that shift; without, it adds one. */
export function ShiftForm({
  lang,
  people,
  facilities,
  day,
  shift,
}: {
  lang: Lang;
  people: { id: string; name: string }[];
  facilities: { id: string; name: string }[];
  day: string;
  shift?: PortalShift;
}) {
  const t = portalWords(lang);
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(
    shift
      ? { personId: shift.personId, facilityId: shift.facilityId, day: shift.start.day, start: shift.start.time, end: shift.end.time }
      : { personId: people[0]!.id, facilityId: facilities[0]!.id, day, start: "07:00", end: "15:00" },
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function submit() {
    setFailure(null);
    start(async () => {
      let updated = false;
      const out: ShiftResult | null = await (shift ? changeShift(shift.id, form) : addShift(form)).catch((e: unknown) => {
        updated = guardAppUpdated(e);
        return null;
      });
      // After a release the page says so and reloads.
      if (updated) return;
      if (!out?.ok) {
        setFailure(out?.message ?? (shift ? t.shiftSaveFailed : t.shiftFailed));
        return;
      }
      // Back to the Monday-to-Sunday week the shift is in.
      router.push(`/shifts?from=${out.from}`);
      toast.add({ title: shift ? t.shiftSaved : t.shiftAdded });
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
          {shift ? t.saveShift : t.addShift}
        </Button>
      </ActionFooter>
    </div>
  );
}
