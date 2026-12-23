"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert, AlertContent, AlertTitle, Button, DialogClose, DialogFooter, Field, FieldControl, FieldDescription, FieldLabel, NativeSelect, useToast } from "@wizeworks/silicaui-react";
import type { PortalShift, PortalShiftView } from "@tendline/contracts";
import { portalWords, type Lang } from "@tendline/i18n";
import { guardAppUpdated } from "@tendline/ui/app-updated";
import { DateField } from "@tendline/ui/date-field";
import { FieldMessage } from "@tendline/ui/field-message";
import Link from "next/link";
import { FormActions } from "@/components/record-parts";
import { clock, label, shortDay } from "@/lib/format";
import { addShift, changeShift, type ShiftResult } from "../actions";
import { addDays, placeHref } from "../place";

/**
 * PORTAL-04: who, where, which day, and from when to when. With `shift` it changes that shift; without, it adds one,
 * and "Who" starts empty, so one tap never adds a shift for the wrong person. Saved, the roster opens in the view it
 * came from (`view`) at the shift's day. With `dialog` it sits in the roster's Add shift or Change dialog: Cancel and
 * the action end it, it says whether anything was changed (to ask before closing), and it closes when saved. On its
 * own page (D-131) Cancel goes back to `cancel`.
 */
export function ShiftForm({
  lang,
  people,
  facilities,
  day,
  shift,
  view,
  today,
  dialog,
  cancel,
}: {
  lang: Lang;
  people: { id: string; name: string }[];
  facilities: { id: string; name: string }[];
  day: string;
  shift?: PortalShift;
  view: PortalShiftView;
  today: string;
  dialog?: { onDirtyChange: (dirty: boolean) => void; onSaved: () => void };
  /** On its own page: where Cancel goes. */
  cancel?: string;
}) {
  const t = portalWords(lang);
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams();
  const toast = useToast();
  const [first] = useState(() =>
    shift
      ? { personId: shift.personId, facilityId: shift.facilityId, day: shift.start.day, start: shift.start.time, end: shift.end.time }
      : { personId: "", facilityId: facilities[0]!.id, day, start: "07:00", end: "15:00" },
  );
  const [form, setForm] = useState(first);
  const [failure, setFailure] = useState<string | null>(null);
  const [noPerson, setNoPerson] = useState(false);
  const [pending, start] = useTransition();
  // Each change tells the dialog at once whether the form still matches how it opened, so Escape right after asks first.
  const set = (key: keyof typeof form) => (value: string) => {
    const next = { ...form, [key]: value };
    setForm(next);
    dialog?.onDirtyChange((Object.keys(first) as (keyof typeof first)[]).some((k) => next[k] !== first[k]));
  };

  // The end as it will be saved: an end at or before the start is the next day (actions.ts).
  const nextDay = form.end <= form.start;
  const ends = form.day && form.end ? `${label(shortDay(nextDay ? addDays(form.day, 1) : form.day, lang), lang)}, ${clock(form.end, lang)}${nextDay ? ` (${t.nextDay})` : ""}` : null;

  function submit() {
    setFailure(null);
    if (!form.personId) {
      setNoPerson(true);
      document.getElementById("shift-person")?.focus();
      return;
    }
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
      const next = placeHref({ view, on: form.day }, today);
      // The dialog leaves the roster where it is when the shift is on the days it shows; else it opens at the shift's day.
      const here = search.size ? `${path}?${search.toString()}` : path;
      if (dialog && next === here) router.refresh();
      else router.push(next);
      dialog?.onSaved();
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
      <Field {...(noPerson ? { status: "error" as const } : {})}>
        {/* A NativeSelect is not a Base UI control: the label and the error name it by id. */}
        <FieldLabel htmlFor="shift-person">{t.shiftPerson}</FieldLabel>
        <NativeSelect
          id="shift-person"
          aria-describedby={noPerson ? "shift-person-error" : undefined}
          value={form.personId}
          onChange={(e) => {
            set("personId")(e.target.value);
            if (e.target.value) setNoPerson(false);
          }}
          aria-invalid={noPerson}
          className="w-full"
        >
          <option value="" disabled>
            {t.choosePerson}
          </option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </NativeSelect>
        <FieldMessage id="shift-person-error">{noPerson ? t.personMissing : null}</FieldMessage>
      </Field>
      {facilities.length > 1 && (
        <Field>
          <FieldLabel htmlFor="shift-facility">{t.shiftFacility}</FieldLabel>
          <NativeSelect id="shift-facility" value={form.facilityId} onChange={(e) => set("facilityId")(e.target.value)} className="w-full">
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
      {/*
        Start and end side by side: two short times fit even on a phone. The Fields are `contents`, so the line saying
        when the shift ends sits under both times at full width while staying inside the Ends Field: a field's hint
        outside its Field makes Base UI throw, and the whole page fails.
      */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        <Field className="contents">
          <FieldLabel className="col-start-1 row-start-1">{t.shiftStart}</FieldLabel>
          <FieldControl render={<input className="input col-start-1 row-start-2 w-full" />} type="time" value={form.start} onValueChange={(v: string) => set("start")(v)} />
        </Field>
        <Field className="contents">
          <FieldLabel className="col-start-2 row-start-1">{t.shiftEnd}</FieldLabel>
          <FieldControl render={<input className="input col-start-2 row-start-2 w-full" />} type="time" value={form.end} onValueChange={(v: string) => set("end")(v)} />
          {ends && (
            <FieldDescription aria-live="polite" className="col-span-2 row-start-3">
              {t.shiftEnds(ends)}
            </FieldDescription>
          )}
        </Field>
      </div>
      {dialog ? (
        <DialogFooter>
          <DialogClose>
            <Button type="button">{t.cancel}</Button>
          </DialogClose>
          <Button type="button" color="primary" loading={pending} onClick={submit}>
            {shift ? t.saveShift : t.addShift}
          </Button>
        </DialogFooter>
      ) : (
        <FormActions>
          {cancel && (
            <Link href={cancel} className="btn">
              {t.cancel}
            </Link>
          )}
          <Button type="button" color="primary" loading={pending} onClick={submit}>
            {shift ? t.saveShift : t.addShift}
          </Button>
        </FormActions>
      )}
    </div>
  );
}
