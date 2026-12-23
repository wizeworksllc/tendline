"use client";

import { useId, useMemo, useState } from "react";
import { Button, Checkbox, Combobox, Fieldset, FieldsetLegend, Label, NativeSelect, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { MISSED_REASONS, SERIES_ENDS, SERIES_EVERY, SERIES_MAX_WEEKS, VISIT_CHANGE_SCOPES, WEEKDAYS, type ClientAvailabilityWindow, type SeriesEnd, type VisitDetail, type VisitOptions } from "@tendline/contracts";
import { ClientTimes } from "@tendline/ui/client-times";
import { FacilityOpen } from "@tendline/ui/facility-open";
import { MoreMenu } from "@tendline/ui/more-menu";
import { CheckboxesField, FormDialog, TextAreaField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { FieldPair, FormSection } from "@/components/record-parts";
import { useWords } from "@/components/lang";
import { cancelVisit, createVisit, markMissed, moveVisit } from "./actions";

/**
 * VISIT-01 (D-131): book a visit against one of the individual's open authorizations. Seven fields or more, so a
 * form page. A good save opens the visit.
 */
export function ScheduleVisitForm({
  options,
  day,
  staffId,
  clientId,
  back,
}: {
  options: VisitOptions;
  day: string;
  staffId?: string | undefined;
  /** Chosen already, as from an individual's record. */
  clientId?: string | undefined;
  back: string;
}) {
  const t = useWords().t.visits.dialogs;
  return (
    <PageForm action={createVisit} submitLabel={t.schedule} cancelHref={back} done={back}>
      {(v) => <ScheduleFields v={v} options={options} day={day} staffId={staffId} clientId={clientId} />}
    </PageForm>
  );
}

function ScheduleFields({
  v,
  options,
  day,
  staffId,
  clientId,
}: {
  v: Record<string, string> | null;
  options: VisitOptions;
  day: string;
  staffId?: string | undefined;
  clientId?: string | undefined;
}) {
  const t = useWords().t.visits.dialogs;
  const [client, setClient] = useState<string>(v?.clientId ?? clientId ?? "");
  const chosen = options.clients.find((c) => c.id === client);
  const own = chosen?.facilityId ?? null;
  return (
    <>
      <FormSection id="visit-who" title={t.whoSection}>
        <ClientAndAuthorization options={options} client={client} setClient={setClient} authorizationId={v?.authorizationId} />
        {chosen && <IndividualTimes windows={chosen.times} zone={options.timesZone} />}
        <FieldPair>
          <StaffChoice staff={options.staff} defaultValue={v?.staffId ?? staffId ?? ""} />
        </FieldPair>
      </FormSection>
      <FormSection id="visit-when" title={t.whenSection}>
        <WhenFields day={v?.day ?? day} start={v?.start ?? "09:00"} end={v?.end ?? "10:00"} />
        <RepeatFields v={v} day={v?.day ?? day} />
      </FormSection>
      <FormSection id="visit-where" title={t.whereSection}>
        <PlaceFields facilities={options.facilities} location={v?.location ?? (own ? "facility" : "home")} facilityId={v?.facilityId ?? own ?? ""} noHome={chosen?.homeOnFile === false} zone={options.timesZone} key={client} />
      </FormSection>
    </>
  );
}

/**
 * SCHED-04: the individual's times that suit and times to avoid, read before
 * the date is picked rather than after the booking asks first.
 */
function IndividualTimes({ windows, zone }: { windows: readonly ClientAvailabilityWindow[]; zone: string | null }) {
  const { lang, f } = useWords();
  return <ClientTimes lang={lang} windows={windows} zone={zone} range={(from, to) => f.clockRange(from, to)} />;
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
 * SCHED-01: a booking can repeat weekly on chosen days, every 1 to 4 weeks,
 * until a day or for a number of visits, up to 26 weeks from the first day.
 * Before saving, the office is told which dates would be skipped and why.
 */
function RepeatFields({ v, day }: { v: Record<string, string> | null; day: string }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const everyId = useId();
  const [on, setOn] = useState(v?.repeat === "yes");
  const [ends, setEnds] = useState<SeriesEnd>((v?.ends as SeriesEnd | undefined) ?? "until");
  const weekday = String(((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1);
  return (
    <div className="flex flex-col gap-3">
      <Checkbox name="repeat" value="yes" checked={on} onChange={(e) => setOn(e.target.checked)} color="primary">
        {t.repeats}
      </Checkbox>
      {on && (
        <div className="flex flex-col gap-4 ps-7">
          <p className="field-description">{t.repeatsHint}</p>
          <CheckboxesField legend={t.onDays} name="weekdays" options={Object.fromEntries(WEEKDAYS.map((d) => [String(d), terms.weekdayShort[d]]))} checked={v?.weekdays ? picked(v.weekdays) : [weekday]} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={everyId}>{t.every}</Label>
              <NativeSelect id={everyId} name="every" defaultValue={v?.every ?? "1"}>
                {SERIES_EVERY.map((n) => (
                  <option key={n} value={n}>{t.everyWeeks(n)}</option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <Fieldset>
            <FieldsetLegend>{t.ends}</FieldsetLegend>
            <RadioGroup name="ends" value={ends} onValueChange={(x) => setEnds(x as SeriesEnd)} orientation="horizontal" color="primary">
              {SERIES_ENDS.map((e) => (
                <RadioOption key={e} value={e}>{terms.seriesEnd[e]}</RadioOption>
              ))}
            </RadioGroup>
          </Fieldset>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {ends === "until" ? (
              <DateTextField mode="pick" label={t.lastDay} name="until" defaultValue={v?.until} min={day} hint={t.upTo(SERIES_MAX_WEEKS)} required />
            ) : (
              <TextField label={t.visitCount} name="count" defaultValue={v?.count ?? "4"} inputMode="numeric" hint={t.upTo(SERIES_MAX_WEEKS)} required />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** SCHED-01: whether a move or cancel is for this visit only, or it and the later ones in its series. Only when later ones exist. */
function ScopeField({ visit, v }: { visit: VisitDetail; v: Record<string, string> | null }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const later = visit.series?.later ?? 0;
  if (later === 0) return null;
  return (
    <Fieldset>
      <FieldsetLegend>{t.which}</FieldsetLegend>
      <RadioGroup name="scope" defaultValue={v?.scope ?? "one"} orientation="horizontal" color="primary">
        {VISIT_CHANGE_SCOPES.map((scope) => (
          <RadioOption key={scope} value={scope}>{terms.visitChangeScope[scope]}</RadioOption>
        ))}
      </RadioGroup>
      <p className="field-description mt-2">{t.whichHint(later)}</p>
    </Fieldset>
  );
}

/**
 * VISIT-10: where the visit is. At a facility, which one: a visit there checks in
 * by the facility's address, with no card. The client's own facility comes first.
 * At home, a client with no home address on file is said so: the location check has nothing to compare.
 */
function PlaceFields({ facilities, location, facilityId, noHome = false, zone }: { facilities: VisitOptions["facilities"]; location: string; facilityId: string; noHome?: boolean; zone: string | null }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const locationId = useId();
  const facilityLabel = useId();
  const [place, setPlace] = useState(location);
  const [facility, setFacility] = useState(facilityId);
  const at = facilities.find((x) => x.id === facility);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={locationId}>{t.location}</Label>
        <NativeSelect id={locationId} name="location" value={place} onChange={(e) => setPlace(e.target.value)} aria-describedby={place === "home" && noHome ? `${locationId}-hint` : undefined}>
          {Object.entries(terms.visitLocation).map(([value, text]) => (
            <option key={value} value={value} disabled={value === "facility" && facilities.length === 0}>{text}</option>
          ))}
        </NativeSelect>
        {place === "home" && noHome && <p id={`${locationId}-hint`} className="field-description text-warning">{t.noHome}</p>}
      </div>
      {place === "facility" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={facilityLabel}>{t.facility}</Label>
          <NativeSelect id={facilityLabel} name="facilityId" value={facility} onChange={(e) => setFacility(e.target.value)} required aria-describedby={`${facilityLabel}-hint`}>
            <option value="">{t.chooseFacility}</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </NativeSelect>
          <div id={`${facilityLabel}-hint`} className="field-description flex flex-col gap-0.5">
            {at && <FacilityFacts facility={at} zone={zone} />}
            <p>{t.facilityHint}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** The client, typed to find, then their authorization. Changing the client clears the authorization. */
function ClientAndAuthorization({
  options,
  client,
  setClient,
  authorizationId,
}: {
  options: VisitOptions;
  client: string;
  setClient: (id: string) => void;
  authorizationId?: string | undefined;
}) {
  const { t: words, f } = useWords();
  const t = words.visits.dialogs;
  const clientLabelId = useId();
  const authId = useId();
  const items = useMemo(
    () =>
      options.clients.map((c) => ({
        value: c.id,
        label: `${c.lastName}, ${c.firstName}${c.uci ? ` · UCI ${c.uci}` : ""}`,
      })),
    [options.clients],
  );
  const chosen = options.clients.find((c) => c.id === client);
  const auths = chosen?.authorizations ?? [];
  const [auth, setAuth] = useState<string>(authorizationId ?? "");
  const authValue = auths.some((a) => a.id === auth) ? auth : auths.length === 1 ? auths[0]!.id : "";
  // VISIT-04: with no note template for the service, the consultant arrives and can't write the note.
  const noForm = auths.find((a) => a.id === authValue && !a.noteForm);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label id={clientLabelId}>{t.client}</Label>
        <Combobox
          items={items}
          value={items.find((i) => i.value === client) ?? null}
          onValueChange={(next) => {
            setClient((next as { value: string } | null)?.value ?? "");
            setAuth("");
          }}
          placeholder={t.clientPlaceholder}
          emptyMessage={t.clientEmpty}
          aria-labelledby={clientLabelId}
          required
        />
        <input type="hidden" name="clientId" value={client} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={authId}>{t.authorization}</Label>
        <NativeSelect
          id={authId}
          name="authorizationId"
          value={authValue}
          onChange={(e) => setAuth(e.target.value)}
          disabled={!chosen}
          required
          aria-describedby={noForm ? `${authId}-hint` : undefined}
        >
          {auths.length !== 1 && <option value="">{chosen ? t.chooseAuthorization : t.chooseClientFirst}</option>}
          {auths.map((a) => (
            <option key={a.id} value={a.id}>
              {t.authOption(a.serviceName, f.dateShort(a.endDate), f.units(a.unitsLeft, a.unit))}
            </option>
          ))}
        </NativeSelect>
        {noForm && (
          <p id={`${authId}-hint`} className="field-description text-warning">
            {t.noNoteForm(noForm.serviceName)}
          </p>
        )}
      </div>
    </div>
  );
}

export function StaffChoice({ staff, defaultValue }: { staff: VisitOptions["staff"]; defaultValue: string }) {
  const t = useWords().t.visits.dialogs;
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t.consultant}</Label>
      {/* A failed save resets the form; the key makes the select take the value that was sent. */}
      <NativeSelect key={defaultValue} id={id} name="staffId" defaultValue={defaultValue} required>
        <option value="">{t.chooseWho}</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>{s.name}, {s.title}</option>
        ))}
      </NativeSelect>
    </div>
  );
}

export function WhenFields({ day, start, end }: { day: string; start: string; end: string }) {
  const t = useWords().t.visits.dialogs;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <DateTextField mode="pick" label={t.date} name="day" defaultValue={day} required />
      <TextField label={t.start} name="start" type="time" defaultValue={start} hint={t.yourTime} required />
      <TextField label={t.end} name="end" type="time" defaultValue={end} hint={t.yourTime} required />
    </div>
  );
}

/**
 * VISIT-01 (D-131): move a visit that has not started: day, time, consultant or place. The individual and the
 * authorization stay. A form page; a good save goes back to the visit.
 */
export function MoveVisitForm({ visit, staff, facilities, zone }: { visit: VisitDetail; staff: VisitOptions["staff"]; facilities: VisitOptions["facilities"]; zone: string | null }) {
  const { t: words } = useWords();
  const t = words.visits.dialogs;
  const back = `/visits/${visit.id}`;
  return (
    <PageForm action={moveVisit.bind(null, visit.id)} submitLabel={words.common.saveChanges} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="visit-who" title={t.whoSection}>
            <FieldPair>
              <StaffChoice staff={staff} defaultValue={v?.staffId ?? visit.staff.id} />
            </FieldPair>
          </FormSection>
          <FormSection id="visit-when" title={t.whenSection}>
            <WhenFields day={v?.day ?? visit.scheduledStart.day} start={v?.start ?? visit.scheduledStart.time} end={v?.end ?? visit.scheduledEnd.time} />
            <ScopeField visit={visit} v={v} />
          </FormSection>
          <FormSection id="visit-where" title={t.whereSection}>
            <PlaceFields facilities={facilities} location={v?.location ?? visit.location} facilityId={v?.facilityId ?? visit.facility?.id ?? ""} zone={zone} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}

/** D-65: a scheduled visit's rare action, cancelling it, sits behind the header's More button. */
export function VisitMoreMenu({ visit }: { visit: VisitDetail }) {
  const { t } = useWords();
  const [cancelling, setCancelling] = useState(false);
  return (
    <>
      <MoreMenu label={t.common.more} items={[{ label: t.visits.dialogs.cancel, onSelect: () => setCancelling(true) }]} />
      <CancelVisitDialog visit={visit} open={cancelling} onOpenChange={setCancelling} />
    </>
  );
}

/** Cancel a visit that has not started. It stays on the record with the reason. */
export function CancelVisitDialog({ visit, open, onOpenChange }: { visit: VisitDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useWords().t.visits.dialogs;
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t.cancelTitle}
      description={t.cancelText}
      action={cancelVisit.bind(null, visit.id)}
      submitLabel={t.cancel}
      submitColor="error"
      closeLabel={t.keep}
      size="sm"
    >
      {(v) => (
        <>
          <TextAreaField label={t.reason} name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} />
          <ScopeField visit={visit} v={v} />
        </>
      )}
    </FormDialog>
  );
}

/** VISIT-01 (D-55): a visit that was due and did not happen. It stays on the record as missed, with the reason. */
export function MarkMissedDialog({ visit }: { visit: VisitDetail }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const reasonId = useId();
  return (
    <FormDialog
      trigger={<Button>{t.missed}</Button>}
      title={t.missedTitle}
      description={t.missedText}
      action={markMissed.bind(null, visit.id)}
      submitLabel={t.missed}
      closeLabel={t.keep}
      size="sm"
    >
      {(v) => (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={reasonId}>{t.missedReason}</Label>
            <NativeSelect id={reasonId} name="reason" defaultValue={v?.reason ?? MISSED_REASONS[0]} required>
              {MISSED_REASONS.map((r) => (
                <option key={r} value={r}>{terms.missedReason[r]}</option>
              ))}
            </NativeSelect>
          </div>
          <TextAreaField label={t.missedNote} name="note" defaultValue={v?.note} maxLength={500} hint={t.missedNoteHint} rows={3} />
        </>
      )}
    </FormDialog>
  );
}
