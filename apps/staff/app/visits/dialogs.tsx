"use client";

import { useId, useMemo, useState } from "react";
import { Button, Combobox, Label, NativeSelect } from "@wizeworks/silicaui-react";
import { MISSED_REASONS, type VisitDetail, type VisitOptions } from "@tendline/contracts";
import { MoreMenu } from "@tendline/ui/more-menu";
import { FormDialog, TextAreaField, DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { cancelVisit, createVisit, markMissed, moveVisit } from "./actions";

/** VISIT-01: book a visit against one of the client's open authorizations. */
export function ScheduleVisitDialog({
  options,
  day,
  staffId,
  clientId,
  color = "primary",
}: {
  options: VisitOptions;
  day: string;
  staffId?: string | undefined;
  /** Chosen already, as on a client's record. */
  clientId?: string | undefined;
  color?: "primary" | undefined;
}) {
  const t = useWords().t.visits.dialogs;
  return (
    <FormDialog
      trigger={<Button color={color}>{t.schedule}</Button>}
      title={t.scheduleTitle}
      description={t.scheduleText}
      action={createVisit}
      submitLabel={t.schedule}
      size="lg"
    >
      {(v) => <ScheduleFields v={v} options={options} day={day} staffId={staffId} clientId={clientId} />}
    </FormDialog>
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
  const [client, setClient] = useState<string>(v?.clientId ?? clientId ?? "");
  const picked = options.clients.find((c) => c.id === client);
  const own = picked?.facilityId ?? null;
  return (
    <>
      <ClientAndAuthorization options={options} client={client} setClient={setClient} authorizationId={v?.authorizationId} />
      <StaffChoice staff={options.staff} defaultValue={v?.staffId ?? staffId ?? ""} />
      <WhenFields day={v?.day ?? day} start={v?.start ?? "09:00"} end={v?.end ?? "10:00"} />
      <PlaceFields facilities={options.facilities} location={v?.location ?? (own ? "facility" : "home")} facilityId={v?.facilityId ?? own ?? ""} noHome={picked?.homeOnFile === false} key={client} />
    </>
  );
}

/**
 * VISIT-10: where the visit is. At a facility, which one: a visit there checks in
 * by the facility's address, with no card. The client's own facility comes first.
 * At home, a client with no home address on file is said so: the location check has nothing to compare.
 */
function PlaceFields({ facilities, location, facilityId, noHome = false }: { facilities: VisitOptions["facilities"]; location: string; facilityId: string; noHome?: boolean }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const locationId = useId();
  const facilityLabel = useId();
  const [place, setPlace] = useState(location);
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
          <NativeSelect key={facilityId} id={facilityLabel} name="facilityId" defaultValue={facilityId} required aria-describedby={`${facilityLabel}-hint`}>
            <option value="">{t.chooseFacility}</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </NativeSelect>
          <p id={`${facilityLabel}-hint`} className="field-description">{t.facilityHint}</p>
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

/** Move a visit that has not started: day, time, consultant or place. The client and authorization stay. */
export function MoveVisitDialog({ visit, staff, facilities }: { visit: VisitDetail; staff: VisitOptions["staff"]; facilities: VisitOptions["facilities"] }) {
  const { t: words, f } = useWords();
  const t = words.visits.dialogs;
  return (
    <FormDialog
      trigger={<Button>{t.move}</Button>}
      title={t.moveTitle}
      description={t.moveText(visit.authorization.number, f.dateShort(visit.authorization.startDate), f.dateShort(visit.authorization.endDate))}
      action={moveVisit.bind(null, visit.id)}
      submitLabel={words.common.saveChanges}
      size="lg"
    >
      {(v) => (
        <>
          <StaffChoice staff={staff} defaultValue={v?.staffId ?? visit.staff.id} />
          <WhenFields day={v?.day ?? visit.scheduledStart.day} start={v?.start ?? visit.scheduledStart.time} end={v?.end ?? visit.scheduledEnd.time} />
          <PlaceFields facilities={facilities} location={v?.location ?? visit.location} facilityId={v?.facilityId ?? visit.facility?.id ?? ""} />
        </>
      )}
    </FormDialog>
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
      {(v) => <TextAreaField label={t.reason} name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} />}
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
