"use client";

import { PageNote } from "@tendline/ui/page-note";
import { useId, useState, useTransition, type FormEvent } from "react";
import { Button, Field, FieldControl, FieldDescription, FieldLabel, FieldStatus, Input, Label, NativeSelect, Textarea } from "@wizeworks/silicaui-react";
import { LOG_KEYS, SERVICE_LOG_PLACE_DETAIL_MAX, SERVICE_LOG_PLACES, SERVICE_LOG_TEXT_MAX, type FacilityName, type NoteAnswer, type NoteAnswers, type ClientService, type ServiceLogDetails, type VisitLogForm, type ServiceLogLocation, type ServiceLogPlace, type VisitTrip } from "@tendline/contracts";
import { logAnswers, logDetails, mileageCents, mileageEdited, placeNeedsWords, unfinishedLogFields } from "@tendline/domain";
import { logFieldLabel } from "@tendline/i18n";
import { FormModalBody, FormModalFoot, useFormModal } from "@tendline/ui/form-modal";
import { LogTemplateSection } from "@tendline/ui/log-template";
import { refreshAfterClose } from "@tendline/ui/page-behind";
import { saveMiles } from "@/app/visits/[id]/actions";
import { saveDetails, saveLocation } from "@/app/visits/[id]/note/actions";
import { useWords } from "@/components/lang";
import { NoteControl } from "@/components/note/note-control";
import { FieldPair, FormSection } from "@/components/record-parts";
import { failedWords, withDeadline } from "@/lib/settle";

const FIXED = SERVICE_LOG_PLACES.filter((p) => p !== "facility");
const isFixed = (value: string): value is Exclude<ServiceLogPlace, "facility"> => (FIXED as readonly string[]).includes(value);
const tenths = (n: number) => Math.round(n * 10) / 10;

/**
 * VISIT-26 to VISIT-29, EXP-02 (D-152): a service log's form. What was done, on the service's own fields; where it was,
 * a facility or another place, with where in words when the place asks; and the miles, with a reason when they are not
 * the ones worked out. Save keeps what is written, finished or not: only Submit visit needs all of it.
 */
export function EditLogForm({ visitId, details, form, kind, location, facilities, trip, flagPercent }: {
  visitId: string;
  details: ServiceLogDetails;
  form: VisitLogForm;
  /** The kind of the visit's service, which picks the template. */
  kind: ClientService | null;
  location: ServiceLogLocation | null;
  facilities: FacilityName[];
  /** The drive, while its miles can still change. */
  trip: VisitTrip | null;
  flagPercent: number;
}) {
  const id = useId();
  const { lang, t, terms, f } = useWords();
  const w = t.submit;
  const m = t.checkout.trip;
  const [answers, setAnswers] = useState<NoteAnswers>(() => logAnswers(details));
  const [first] = useState(answers);
  const wasPlace = location ? (location.facility?.id ?? location.place) : "";
  const wasWhere = location?.detail ?? "";
  const [place, setPlace] = useState(wasPlace);
  const [where, setWhere] = useState(wasWhere);
  // Miles typed for a trip whose road distance is unknown are the whole drive; the commute comes off after.
  const unknown = trip?.roadMiles === null;
  const wasMiles = trip ? String(unknown ? tenths(trip.claimedMiles + trip.commuteMiles) : trip.claimedMiles) : "";
  const wasReason = trip?.editReason ?? "";
  const [miles, setMiles] = useState(wasMiles);
  const [reason, setReason] = useState(wasReason);
  const [error, setError] = useState<{ at: "where" | "miles" | "reason" | "send"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const newDetails = answers !== first;
  const newPlace = place !== wasPlace || where.trim() !== wasWhere;
  const newMiles = trip !== null && (miles !== wasMiles || reason !== wasReason);
  const { leave, close } = useFormModal(() => newDetails || newPlace || newMiles);

  const asks = isFixed(place) && placeNeedsWords({ place, detail: null }) ? place : null;
  const typed = Number(miles);
  const valid = miles !== "" && Number.isFinite(typed) && typed >= 0 && typed <= 500;
  const worked = trip?.calculatedMiles ?? null;
  const asWorked = valid && tenths(typed) === (worked ?? 0);
  const pays = trip && valid && trip.rateMills !== null ? mileageCents(Math.max(0, unknown ? typed - trip.commuteMiles : typed), trip.rateMills) : null;
  const big = newMiles && valid && !asWorked && mileageEdited(worked, typed, { mileageFlagPercent: flagPercent });
  const needed = new Set(unfinishedLogFields(form.fields, logDetails(answers)).map((x) => x.key));

  function change(key: string, value: NoteAnswer | undefined) {
    setAnswers((now) => {
      const next = { ...now };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (newPlace && asks && !where.trim()) return setError({ at: "where", text: w.needsWhere });
    if (newMiles && !valid) return setError({ at: "miles", text: m.milesRange });
    if (newMiles && !asWorked && !reason.trim()) return setError({ at: "reason", text: worked === null ? m.sayHow : m.sayWhy });
    setError(null);
    startSaving(async () => {
      const sends = [
        newDetails && (() => saveDetails(visitId, logDetails(answers))),
        newPlace && place && (() => saveLocation(visitId, isFixed(place) ? { place, ...(asks ? { detail: where.trim() } : {}) } : { place: "facility", facilityId: place })),
        newMiles && (() => saveMiles(visitId, { claimedMiles: typed, ...(asWorked ? {} : { reason: reason.trim() }) })),
      ];
      for (const send of sends) {
        if (!send) continue;
        const result = await withDeadline<{ error: string | null }>(send()).catch((x: unknown) => ({ error: failedWords(x, t.outbox) }));
        if (result.error !== null) return setError({ at: "send", text: result.error });
      }
      // The log and the list behind it show what was saved.
      refreshAfterClose();
      close();
    });
  }

  return (
    <form onSubmit={save} noValidate className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        <LogTemplateSection form kind={kind} version={form.version} newest={form.newest} lang={lang}>
          {form.fields.map((x) => (
            <NoteControl
              key={x.key}
              field={{ ...x, label: logFieldLabel(x, lang) }}
              value={answers[x.key]}
              pills
              behaviors={[]}
              steps={[]}
              disabled={saving}
              missing={false}
              max={x.key === LOG_KEYS.performed || x.key === LOG_KEYS.details ? SERVICE_LOG_TEXT_MAX : undefined}
              onChange={(v) => change(x.key, v)}
            />
          ))}
          {needed.size > 0 && <p className="text-sm text-secondary">{t.serviceLogs.writeFirst}</p>}
        </LogTemplateSection>
        <FormSection id={`${id}-place`} title={t.serviceLogs.place}>
          <FieldPair>
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor={`${id}-at`}>{w.location}</Label>
              <NativeSelect
                id={`${id}-at`}
                value={place}
                disabled={saving}
                onChange={(e) => {
                  setPlace(e.target.value);
                  setWhere("");
                  setError(null);
                }}
              >
                <option value="" disabled>{w.chooseLocation}</option>
                {facilities.length > 0 && (
                  <optgroup label={w.facilities}>
                    {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </optgroup>
                )}
                <optgroup label={w.otherPlaces}>
                  {FIXED.map((p) => <option key={p} value={p}>{terms.serviceLogPlace[p]}</option>)}
                </optgroup>
              </NativeSelect>
            </div>
            {asks && (
              <Field invalid={error?.at === "where"}>
                <FieldLabel>{asks === "other" ? w.whereOther : w.whereCommunity}</FieldLabel>
                <FieldControl value={where} maxLength={SERVICE_LOG_PLACE_DETAIL_MAX} autoComplete="off" aria-invalid={error?.at === "where" || undefined} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhere(e.target.value)} />
                {error?.at === "where" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
              </Field>
            )}
            {trip && (
              <Field invalid={error?.at === "miles"}>
                <FieldLabel>{m.milesLabel}</FieldLabel>
                <FieldControl render={<Input inputMode="decimal" />} value={miles} autoComplete="off" aria-invalid={error?.at === "miles" || undefined} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMiles(e.target.value.replace(/[^\d.]/g, ""))} />
                <FieldDescription>
                  {worked === null || unknown ? m.noWorkedOut : trip.commuteMiles > 0 ? m.byRoadLess(f.miles(worked), f.miles(trip.commuteMiles)) : m.byRoad(f.miles(worked))}
                  {pays !== null && ` ${m.pays}: ${f.money(pays)}.`}
                </FieldDescription>
                {error?.at === "miles" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
              </Field>
            )}
          </FieldPair>
          {trip && !asWorked && (newMiles || wasReason) && (
            <Field invalid={error?.at === "reason"}>
              <FieldLabel>{worked === null ? m.howCounted : m.whyDifferent}</FieldLabel>
              <FieldControl render={<Textarea rows={2} />} value={reason} maxLength={500} aria-invalid={error?.at === "reason" || undefined} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReason(e.target.value)} />
              <FieldDescription>{worked === null ? m.howExample : m.whyExample}</FieldDescription>
              {error?.at === "reason" && <FieldStatus status="error" attached={false}>{error.text}</FieldStatus>}
            </Field>
          )}
          {big && <PageNote color="warning">{m.bigChange}</PageNote>}
        </FormSection>
        {error?.at === "send" && <PageNote role="alert" color="error">{error.text}</PageNote>}
      </FormModalBody>
      <FormModalFoot>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" loading={saving}>{t.serviceLogs.save}</Button>
      </FormModalFoot>
    </form>
  );
}
