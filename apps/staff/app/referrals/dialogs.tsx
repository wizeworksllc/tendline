"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldControl,
  FieldLabel,
} from "@wizeworks/silicaui-react";
import { Check, Copy, ExternalLink } from "@tendline/ui/icons";
import { GUARDIAN_ROLES, LIVING_SITUATIONS, REFERRAL_RISKS, STAFF_REFERRAL_SOURCES, type LocalTime, type ReferralDetail, type ReferralMove, type StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, TextAreaField, TextField, picked } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { acceptReferral, addReferral, moveReferral } from "./actions";

export interface CenterOption {
  id: string;
  label: string;
}

const pick = <K extends string>(keys: readonly K[], names: Record<K, string>) => Object.fromEntries(keys.map((k) => [k, names[k]]));

/**
 * WEB-03: the agency's public referral form, to paste into an email to a
 * Service Coordinator. Opening the form needs no account.
 */
export function ReferralFormLinkDialog({ url }: { url: string | null }) {
  const { t } = useWords();
  const w = t.clients.referrals;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <Dialog onOpenChange={() => setCopied(false)}>
      <DialogTrigger>
        <Button>{w.formLink}</Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.formLink}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{w.formText}</DialogDescription>
        {url ? (
          <div className="mt-2 flex flex-col gap-3">
            <Field>
              <FieldLabel>{w.link}</FieldLabel>
              <FieldControl value={url} readOnly onFocus={(e) => e.currentTarget.select()} className="font-mono text-sm" />
            </Field>
            <p aria-live="polite" className="min-h-5 text-sm text-success">
              {copied && w.copiedNote}
            </p>
          </div>
        ) : (
          <Alert color="warning" variant="soft" className="mt-2">
            {w.noWebsite}
          </Alert>
        )}
        <DialogFooter>
          <DialogClose>
            <Button type="button" variant="ghost" color="neutral">{t.common.close}</Button>
          </DialogClose>
          {url && (
            <>
              <Button render={<a href={url} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink aria-hidden className="size-4" />
                {w.openForm}
              </Button>
              <Button color="primary" onClick={copy}>
                {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied ? w.copied : w.copy}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** REF-03: log a referral that came by email or phone, in under a minute. */
export function AddReferralDialog({ centers, now }: { centers: CenterOption[]; now: LocalTime }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  return (
    <FormDialog
      trigger={<Button color="primary">{w.add}</Button>}
      title={w.addTitle}
      description={w.addText}
      action={addReferral}
      submitLabel={w.add}
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ChoiceField label={w.cameBy} name="source" options={pick(STAFF_REFERRAL_SOURCES, terms.referralSource)} defaultValue={v?.source ?? "email"} />
            <TextField label={w.dateReceived} name="day" type="date" defaultValue={v?.day ?? now.day} required />
            <TextField label={w.timeReceived} name="time" type="time" defaultValue={v?.time ?? now.time} hint={w.yourTime} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName} required maxLength={80} />
            <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName} required maxLength={80} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={k.dob} name="dob" type="date" defaultValue={v?.dob} required />
            <TextField label={k.uci} name="uci" defaultValue={v?.uci} mono maxLength={7} hint={w.uciHint} />
            <ChoiceField label={w.languageHome} name="language" options={terms.language} defaultValue={v?.language ?? "en"} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={k.service} name="service" options={terms.serviceLong} defaultValue={v?.service ?? "crisis"} />
            <ChoiceField
              label={k.regionalCenter}
              name="regionalCenterId"
              options={Object.fromEntries(centers.map((c) => [c.id, c.label]))}
              defaultValue={v?.regionalCenterId ?? centers[0]?.id ?? ""}
            />
          </div>
          <TextAreaField label={w.reasonForReferral} name="reason" defaultValue={v?.reason} maxLength={4000} rows={3} required />
          <TextAreaField label={w.behaviorsOfConcern} name="behaviors" defaultValue={v?.behaviors} maxLength={2000} rows={3} hint={w.behaviorsHint} />
          <CheckboxesField legend={w.risks} name="risks" options={pick(REFERRAL_RISKS, terms.referralRisk)} checked={picked(v?.risks)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.diagnosis} name="diagnosis" defaultValue={v?.diagnosis} maxLength={300} />
            <ChoiceField label={w.livesWhere} name="living" options={{ "": k.notGiven, ...pick(LIVING_SITUATIONS, terms.livingSituation) }} defaultValue={v?.living ?? ""} />
            <TextField label={w.schoolOrProgram} name="school" defaultValue={v?.school} maxLength={200} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.guardian} name="guardianName" defaultValue={v?.guardianName} maxLength={120} />
            <ChoiceField label={w.guardianRole} name="guardianRole" options={{ "": k.notGiven, ...pick(GUARDIAN_ROLES, terms.guardianRole) }} defaultValue={v?.guardianRole ?? ""} />
            <TextField label={w.guardianPhone} name="guardianPhone" type="tel" defaultValue={v?.guardianPhone} maxLength={40} />
          </div>
          <CheckboxesField legend={w.interpreter} name="interpreter" options={{ yes: w.needsInterpreter }} checked={picked(v?.interpreter)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.serviceCoordinator} name="coordinatorName" defaultValue={v?.coordinatorName} required maxLength={120} />
            <TextField label={w.coordinatorPhone} name="coordinatorPhone" type="tel" defaultValue={v?.coordinatorPhone} maxLength={40} />
            <TextField label={w.coordinatorEmail} name="coordinatorEmail" type="email" defaultValue={v?.coordinatorEmail} maxLength={200} />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** REF-06: accept the referral. The client record is made from it, so nothing is typed again. */
export function AcceptDialog({ referral: r, bcbas }: { referral: ReferralDetail; bcbas: StaffMember[] }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const k = t.clients.field;
  const name = `${r.firstName} ${r.lastName}`;
  const existing = r.existingClient;
  return (
    <FormDialog
      trigger={<Button color="primary">{existing ? w.acceptAdd : w.acceptNew}</Button>}
      title={existing ? w.acceptAddTitle : w.acceptNewTitle}
      description={existing ? w.acceptAddText(`${existing.firstName} ${existing.lastName}`) : w.acceptNewText(name)}
      action={acceptReferral.bind(null, r.id, Boolean(existing))}
      submitLabel={w.acceptSubmit}
      size="lg"
    >
      {(v) => (
        <>
          <CheckboxesField legend={k.services} name="services" options={terms.serviceLong} checked={v ? picked(v.services) : [...new Set([...(existing?.services ?? []), r.service])]} />
          <ChoiceField
            label={k.bcba}
            name="bcbaId"
            options={{ "": existing ? w.keepAsIs : k.notAssignedYet, ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
            defaultValue={v?.bcbaId ?? ""}
          />
          <TextAreaField label={w.note} name="note" defaultValue={v?.note} maxLength={1000} rows={2} hint={w.noteHint} />
        </>
      )}
    </FormDialog>
  );
}

/** A waitlist or a decline says why; a contact may go without a note. */
const NOTE_REQUIRED: Record<ReferralMove, boolean> = { contacted: false, waitlisted: true, declined: true };

/** REF-05: one status change, with its note. */
export function MoveDialog({ id, status, name }: { id: string; status: ReferralMove; name: string }) {
  const { t } = useWords();
  const m = t.clients.referrals.move[status];
  return (
    <FormDialog
      trigger={<Button>{m.label}</Button>}
      title={m.title}
      description={name}
      action={moveReferral.bind(null, id, status)}
      submitLabel={m.submit}
      submitColor={status === "declined" ? "error" : "primary"}
    >
      {(v) => <TextAreaField label={m.field} name="note" defaultValue={v?.note} maxLength={1000} rows={3} required={NOTE_REQUIRED[status]} hint={m.hint} />}
    </FormDialog>
  );
}
