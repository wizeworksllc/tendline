"use client";

import { useId, useState } from "react";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertTitle,
  Checkbox,
  CheckboxGroup,
  CheckboxOption,
  Field,
  FieldControl,
  FieldDescription,
  FieldLabel,
  Fieldset,
  FieldsetLegend,
  Input,
  Label,
  NativeSelect,
  RadioGroup,
  RadioOption,
} from "@wizeworks/silicaui-react";
import { SERIES_ENDS, SERIES_EVERY, SERIES_MAX_WEEKS, VISIT_CHANGE_SCOPES, VISIT_LOCATIONS, WEEKDAYS, type ClientAvailabilityWindow, type SeriesEnd, type VisitChangeScope, type VisitLocation, type VisitOptions } from "@tendline/contracts";
import { ClientTimes } from "@tendline/ui/client-times";
import { FacilityOpen } from "@tendline/ui/facility-open";
import { DateField } from "@tendline/ui/date-field";
import { AlertTriangle } from "@tendline/ui/icons";
import { useWords } from "./lang";

/** SCHED-06: the day and the hours of a visit, on the person's own clock (D-26). */
export function WhenFields({ day, start, end, dayLabel, min, noDay = false }: { day: string; start: string; end: string; dayLabel: string; min: string; noDay?: boolean }) {
  const { lang, t } = useWords();
  const w = t.book;
  const id = useId();
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {!noDay && (
        <Field>
          <FieldLabel id={`${id}-day`}>{dayLabel}</FieldLabel>
          <DateField mode="pick" lang={lang} name="day" labelledBy={`${id}-day`} defaultValue={day} min={min} required size="lg" />
        </Field>
      )}
      <Field>
        <FieldLabel>{w.start}</FieldLabel>
        <FieldControl render={<Input type="time" size="lg" />} name="start" defaultValue={start} required />
        <FieldDescription>{w.yourTime}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>{w.end}</FieldLabel>
        <FieldControl render={<Input type="time" size="lg" />} name="end" defaultValue={end} required />
        <FieldDescription>{w.yourTime}</FieldDescription>
      </Field>
    </div>
  );
}

/**
 * VISIT-10: where the visit is. At a facility, which one: a visit there checks in
 * by the facility's address, with no card. At home, a client with no home
 * address on file is said so: the location check has nothing to compare.
 */
export function PlaceFields({ facilities, location, facilityId, noHome, zone }: { facilities: VisitOptions["facilities"]; location: VisitLocation; facilityId: string; noHome: boolean; zone: string | null }) {
  const { t, terms } = useWords();
  const w = t.book;
  const id = useId();
  const [place, setPlace] = useState<VisitLocation>(location);
  const [facility, setFacility] = useState(facilityId);
  const at = facilities.find((x) => x.id === facility);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-place`} className="font-semibold">{w.place}</Label>
        <NativeSelect id={`${id}-place`} name="location" size="lg" value={place} onChange={(e) => setPlace(e.target.value as VisitLocation)} aria-describedby={place === "home" && noHome ? `${id}-home` : undefined}>
          {VISIT_LOCATIONS.map((l) => (
            <option key={l} value={l} disabled={l === "facility" && facilities.length === 0}>{terms.visitLocation[l]}</option>
          ))}
        </NativeSelect>
        {place === "home" && noHome && <p id={`${id}-home`} className="text-sm text-warning">{w.noHome}</p>}
      </div>
      {place === "facility" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-facility`} className="font-semibold">{w.facility}</Label>
          <NativeSelect id={`${id}-facility`} name="facilityId" size="lg" value={facility} onChange={(e) => setFacility(e.target.value)} required aria-describedby={`${id}-facility-hint`}>
            <option value="">{w.chooseFacility}</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </NativeSelect>
          <div id={`${id}-facility-hint`} className="flex flex-col gap-0.5 text-sm text-secondary">
            {at && <FacilityFacts facility={at} zone={zone} />}
            <p>{w.facilityHint}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** VISIT-10: the facility's address, which check-in is measured from, and its phone; D-127: the hours it is open. */
function FacilityFacts({ facility, zone }: { facility: VisitOptions["facilities"][number]; zone: string | null }) {
  const { lang, f } = useWords();
  return (
    <>
      <p className="text-base-content">
        {facility.addressLine}, {facility.city}
        {facility.phone && (
          <>
            {" · "}
            <a href={`tel:${facility.phone}`} className="link">{facility.phone}</a>
          </>
        )}
      </p>
      <FacilityOpen lang={lang} windows={facility.hours} zone={zone} range={(from, to) => f.clockRange(from, to)} />
    </>
  );
}

/**
 * SCHED-04: the individual's times that suit and times to avoid, read before
 * the date is picked rather than after the booking asks first.
 */
export function IndividualTimes({ windows, zone }: { windows: readonly ClientAvailabilityWindow[]; zone: string | null }) {
  const { lang, f } = useWords();
  return <ClientTimes lang={lang} windows={windows} zone={zone} range={(from, to) => f.clockRange(from, to)} />;
}

/**
 * SCHED-01: a booking can repeat weekly on chosen days, every 1 to 4 weeks,
 * until a day or for a number of visits, up to 26 weeks from the first day.
 */
export function RepeatFields({ day, min, on, onChange }: { day: string; min: string; on: boolean; onChange: (on: boolean) => void }) {
  const { lang, t, terms } = useWords();
  const w = t.book;
  const id = useId();
  const weekday = ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const [days, setDays] = useState<string[]>([String(weekday)]);
  const [ends, setEnds] = useState<SeriesEnd>("until");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-11 items-center">
        <Checkbox name="repeat" value="yes" checked={on} onChange={(e) => onChange(e.target.checked)} color="primary">
          {w.repeats}
        </Checkbox>
      </div>
      {on && (
        <div className="flex flex-col gap-4 ps-7">
          <p className="text-sm text-secondary">{w.repeatsHint}</p>
          <Fieldset className="gap-2">
            <FieldsetLegend>{w.onDays}</FieldsetLegend>
            <CheckboxGroup value={days} onValueChange={setDays} color="primary" className="grid grid-cols-2 gap-x-4 gap-y-0 sm:grid-cols-4 lg:grid-cols-7">
              {WEEKDAYS.map((d) => (
                <CheckboxOption key={d} value={String(d)} className="min-h-11">{terms.weekdayShort[d]}</CheckboxOption>
              ))}
            </CheckboxGroup>
            {days.map((d) => <input key={d} type="hidden" name="weekdays" value={d} />)}
          </Fieldset>
          <div className="flex flex-col gap-1.5 sm:max-w-xs">
            <Label htmlFor={`${id}-every`} className="font-semibold">{w.every}</Label>
            <NativeSelect id={`${id}-every`} name="every" size="lg" defaultValue="1">
              {SERIES_EVERY.map((n) => (
                <option key={n} value={n}>{w.everyWeeks(n)}</option>
              ))}
            </NativeSelect>
          </div>
          <Fieldset className="gap-2">
            <FieldsetLegend>{w.ends}</FieldsetLegend>
            <RadioGroup value={ends} onValueChange={(x) => setEnds(x as SeriesEnd)} color="primary" className="flex flex-col gap-0 sm:flex-row sm:gap-page">
              {SERIES_ENDS.map((e) => (
                <RadioOption key={e} value={e} className="min-h-11">{terms.seriesEnd[e]}</RadioOption>
              ))}
            </RadioGroup>
            <input type="hidden" name="ends" value={ends} />
          </Fieldset>
          <div className="sm:max-w-xs">
            {ends === "until" ? (
              <Field key="until">
                <FieldLabel id={`${id}-until`}>{w.lastDay}</FieldLabel>
                <DateField mode="pick" lang={lang} name="until" labelledBy={`${id}-until`} min={min} required size="lg" placeholder={w.pickDay} />
                <FieldDescription>{w.upTo(SERIES_MAX_WEEKS)}</FieldDescription>
              </Field>
            ) : (
              <Field key="count">
                <FieldLabel>{w.visitCount}</FieldLabel>
                <FieldControl render={<Input inputMode="numeric" size="lg" />} name="count" defaultValue="4" required />
                <FieldDescription>{w.upTo(SERIES_MAX_WEEKS)}</FieldDescription>
              </Field>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** SCHED-01: a change or cancel for this visit only, or it and its series' later visits. Only when later ones exist. */
export function ScopeField({ later, scope, onChange }: { later: number; scope: VisitChangeScope; onChange: (scope: VisitChangeScope) => void }) {
  const { t, terms } = useWords();
  const w = t.change;
  if (later === 0) return null;
  return (
    <Fieldset className="gap-2">
      <FieldsetLegend>{w.which}</FieldsetLegend>
      <RadioGroup value={scope} onValueChange={(x) => onChange(x as VisitChangeScope)} color="primary" className="flex flex-col gap-0 sm:flex-row sm:gap-page">
        {VISIT_CHANGE_SCOPES.map((s) => (
          <RadioOption key={s} value={s} className="min-h-11">{terms.visitChangeScope[s]}</RadioOption>
        ))}
      </RadioGroup>
      <input type="hidden" name="scope" value={scope} />
      <p className="text-sm text-secondary">{w.whichHint(later)}</p>
    </Fieldset>
  );
}

/**
 * AUTH-05, SCHED-02: what the API asks the person to read first (dates it will
 * skip, units, hours, time off), and the box that books or saves anyway.
 */
export function AskFirst({ warning, title, label }: { warning: string; title: string; label: string }) {
  return (
    <Alert color="warning" variant="soft" role="alert">
      <AlertTriangle aria-hidden />
      <AlertContent className="gap-3">
        <div className="flex flex-col gap-1">
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{warning}</AlertDescription>
        </div>
        <div className="flex min-h-11 items-center">
          <Checkbox name="acknowledge" value="yes" color="primary" required>
            {label}
          </Checkbox>
        </div>
      </AlertContent>
    </Alert>
  );
}

/** A refused save: the API's words say what to fix. */
export function Refused({ error }: { error: string }) {
  return (
    <Alert color="error" variant="soft" role="alert">
      <AlertTriangle aria-hidden />
      <AlertContent>
        <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}
