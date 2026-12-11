"use client";

import { Button } from "@wizeworks/silicaui-react";
import { STAFF_REFERRAL_SOURCES, type LocalTime, type ReferralDetail, type ReferralMove, type StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, TextAreaField, TextField, picked } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { acceptReferral, addReferral, moveReferral } from "./actions";

export interface CenterOption {
  id: string;
  label: string;
}

const pick = <K extends string>(keys: readonly K[], names: Record<K, string>) => Object.fromEntries(keys.map((k) => [k, names[k]]));

/** REF-03: log a referral that came by email or phone, in under a minute. */
export function AddReferralDialog({ centers, now }: { centers: CenterOption[]; now: LocalTime }) {
  return (
    <FormDialog
      trigger={<Button color="primary">Add referral</Button>}
      title="Add a referral"
      description="For a referral that came by email or phone. The 24-hour clock starts from when it arrived."
      action={addReferral}
      submitLabel="Add referral"
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <ChoiceField label="Came by" name="source" options={pick(STAFF_REFERRAL_SOURCES, words.referralSource)} defaultValue={v?.source ?? "email"} />
            <TextField label="Date received" name="day" type="date" defaultValue={v?.day ?? now.day} required />
            <TextField label="Time received" name="time" type="time" defaultValue={v?.time ?? now.time} hint="Your time" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" name="firstName" defaultValue={v?.firstName} required maxLength={80} />
            <TextField label="Last name" name="lastName" defaultValue={v?.lastName} required maxLength={80} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Date of birth" name="dob" type="date" defaultValue={v?.dob} required />
            <TextField label="UCI" name="uci" defaultValue={v?.uci} mono maxLength={7} hint="7 digits, if known" />
            <ChoiceField label="Language at home" name="language" options={words.language} defaultValue={v?.language ?? "en"} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Service" name="service" options={words.serviceLong} defaultValue={v?.service ?? "crisis"} />
            <ChoiceField
              label="Regional Center"
              name="regionalCenterId"
              options={Object.fromEntries(centers.map((c) => [c.id, c.label]))}
              defaultValue={v?.regionalCenterId ?? centers[0]?.id ?? ""}
            />
          </div>
          <TextAreaField label="Reason for referral" name="reason" defaultValue={v?.reason} maxLength={4000} rows={3} required />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Service Coordinator" name="coordinatorName" defaultValue={v?.coordinatorName} required maxLength={120} />
            <TextField label="Coordinator phone" name="coordinatorPhone" type="tel" defaultValue={v?.coordinatorPhone} maxLength={40} />
            <TextField label="Coordinator email" name="coordinatorEmail" type="email" defaultValue={v?.coordinatorEmail} maxLength={200} />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** REF-06: accept the referral. The client record is made from it, so nothing is typed again. */
export function AcceptDialog({ referral: r, bcbas }: { referral: ReferralDetail; bcbas: StaffMember[] }) {
  const name = `${r.firstName} ${r.lastName}`;
  const existing = r.existingClient;
  return (
    <FormDialog
      trigger={<Button color="primary">{existing ? "Accept and add to client" : "Accept and create client"}</Button>}
      title={existing ? "Accept and add to the client" : "Accept and create the client"}
      description={
        existing
          ? `${existing.firstName} ${existing.lastName} is already a client with this UCI. Accepting adds the services below to their record.`
          : `This makes a client record for ${name} from the referral: name, date of birth, UCI, language, Regional Center and coordinator.`
      }
      action={acceptReferral.bind(null, r.id, Boolean(existing))}
      submitLabel="Accept referral"
      size="lg"
    >
      {(v) => (
        <>
          <CheckboxesField legend="Services" name="services" options={words.serviceLong} checked={v ? picked(v.services) : [...new Set([...(existing?.services ?? []), r.service])]} />
          <ChoiceField
            label="BCBA"
            name="bcbaId"
            options={{ "": existing ? "Keep as it is" : "Not assigned yet", ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
            defaultValue={v?.bcbaId ?? ""}
          />
          <TextAreaField label="Note" name="note" defaultValue={v?.note} maxLength={1000} rows={2} hint="Kept with the referral's history." />
        </>
      )}
    </FormDialog>
  );
}

const MOVE: Record<ReferralMove, { label: string; title: string; field: string; hint: string; required: boolean; submit: string }> = {
  contacted: {
    label: "Log contact",
    title: "Log a contact",
    field: "What happened",
    hint: "For example: left a voicemail, or spoke with the coordinator. The first contact stops the clock.",
    required: false,
    submit: "Log contact",
  },
  waitlisted: {
    label: "Waitlist",
    title: "Waitlist the referral",
    field: "Reason",
    hint: "What it waits for, such as a consultant who speaks the family's language.",
    required: true,
    submit: "Waitlist",
  },
  declined: {
    label: "Decline",
    title: "Decline the referral",
    field: "Reason",
    hint: "Say why, in words you would give the coordinator. A declined referral is final.",
    required: true,
    submit: "Decline referral",
  },
};

/** REF-05: one status change, with its note. */
export function MoveDialog({ id, status, name }: { id: string; status: ReferralMove; name: string }) {
  const m = MOVE[status];
  return (
    <FormDialog
      trigger={<Button>{m.label}</Button>}
      title={m.title}
      description={name}
      action={moveReferral.bind(null, id, status)}
      submitLabel={m.submit}
      submitColor={status === "declined" ? "error" : "primary"}
    >
      {(v) => <TextAreaField label={m.field} name="note" defaultValue={v?.note} maxLength={1000} rows={3} required={m.required} hint={m.hint} />}
    </FormDialog>
  );
}
