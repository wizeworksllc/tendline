"use client";

import { useId, useMemo, useState } from "react";
import { Button, Combobox, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { VisitDetail, VisitOptions } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { formatShortDay } from "@/lib/format";
import { unitsText } from "@/lib/visits";
import { words } from "@/lib/words";
import { cancelVisit, createVisit, moveVisit } from "./actions";

const LOCATIONS = words.visitLocation;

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
  return (
    <FormDialog
      trigger={<Button color={color}>Schedule visit</Button>}
      title="Schedule a visit"
      description="Choose the client first: the visit is billed against one of their open authorizations."
      action={createVisit}
      submitLabel="Schedule visit"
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
  const own = options.clients.find((c) => c.id === client)?.facilityId ?? null;
  return (
    <>
      <ClientAndAuthorization options={options} client={client} setClient={setClient} authorizationId={v?.authorizationId} />
      <StaffChoice staff={options.staff} defaultValue={v?.staffId ?? staffId ?? ""} />
      <WhenFields day={v?.day ?? day} start={v?.start ?? "09:00"} end={v?.end ?? "10:00"} />
      <PlaceFields facilities={options.facilities} location={v?.location ?? (own ? "facility" : "home")} facilityId={v?.facilityId ?? own ?? ""} key={client} />
    </>
  );
}

/**
 * VISIT-10: where the visit is. At a facility, which one: a visit there checks in
 * by the facility's address, with no card. The client's own facility comes first.
 */
function PlaceFields({ facilities, location, facilityId }: { facilities: VisitOptions["facilities"]; location: string; facilityId: string }) {
  const locationId = useId();
  const facilityLabel = useId();
  const [place, setPlace] = useState(location);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={locationId}>Location</Label>
        <NativeSelect id={locationId} name="location" value={place} onChange={(e) => setPlace(e.target.value)}>
          {Object.entries(LOCATIONS).map(([value, text]) => (
            <option key={value} value={value} disabled={value === "facility" && facilities.length === 0}>{text}</option>
          ))}
        </NativeSelect>
      </div>
      {place === "facility" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={facilityLabel}>Facility</Label>
          <NativeSelect key={facilityId} id={facilityLabel} name="facilityId" defaultValue={facilityId} required aria-describedby={`${facilityLabel}-hint`}>
            <option value="">Choose the facility</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </NativeSelect>
          <p id={`${facilityLabel}-hint`} className="field-description">Checked in by the facility's address. No card needed.</p>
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

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label id={clientLabelId}>Client</Label>
        <Combobox
          items={items}
          value={items.find((i) => i.value === client) ?? null}
          onValueChange={(next) => {
            setClient((next as { value: string } | null)?.value ?? "");
            setAuth("");
          }}
          placeholder="Last name or UCI"
          emptyMessage="No active client with an open authorization matches"
          aria-labelledby={clientLabelId}
          required
        />
        <input type="hidden" name="clientId" value={client} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={authId}>Authorization</Label>
        <NativeSelect id={authId} name="authorizationId" value={authValue} onChange={(e) => setAuth(e.target.value)} disabled={!chosen} required>
          {auths.length !== 1 && <option value="">{chosen ? "Choose an authorization" : "Choose the client first"}</option>}
          {auths.map((a) => (
            <option key={a.id} value={a.id}>
              {a.serviceName} · ends {formatShortDay(a.endDate)} · {unitsText(a.unitsLeft, a.unit)} left
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}

export function StaffChoice({ staff, defaultValue }: { staff: VisitOptions["staff"]; defaultValue: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Consultant</Label>
      {/* A failed save resets the form; the key makes the select take the value that was sent. */}
      <NativeSelect key={defaultValue} id={id} name="staffId" defaultValue={defaultValue} required>
        <option value="">Choose who will go</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>{s.name}, {s.title}</option>
        ))}
      </NativeSelect>
    </div>
  );
}

export function WhenFields({ day, start, end }: { day: string; start: string; end: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <TextField label="Date" name="day" type="date" defaultValue={day} required />
      <TextField label="Start" name="start" type="time" defaultValue={start} hint="Your time" required />
      <TextField label="End" name="end" type="time" defaultValue={end} hint="Your time" required />
    </div>
  );
}

/** Move a visit that has not started: day, time, consultant or place. The client and authorization stay. */
export function MoveVisitDialog({ visit, staff, facilities }: { visit: VisitDetail; staff: VisitOptions["staff"]; facilities: VisitOptions["facilities"] }) {
  return (
    <FormDialog
      trigger={<Button>Move visit</Button>}
      title="Move this visit"
      description={`Still billed against authorization ${visit.authorization.number}, which covers ${formatShortDay(visit.authorization.startDate)} to ${formatShortDay(visit.authorization.endDate)}.`}
      action={moveVisit.bind(null, visit.id)}
      submitLabel="Save changes"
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

/** Cancel a visit that has not started. It stays on the record with the reason. */
export function CancelVisitDialog({ visit }: { visit: VisitDetail }) {
  return (
    <FormDialog
      trigger={<Button variant="ghost" color="error">Cancel visit</Button>}
      title="Cancel this visit"
      description="The visit stays on the record as cancelled, with your reason. Nothing is billed."
      action={cancelVisit.bind(null, visit.id)}
      submitLabel="Cancel visit"
      submitColor="error"
      closeLabel="Keep visit"
      size="sm"
    >
      {(v) => <TextAreaField label="Reason" name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} />}
    </FormDialog>
  );
}
