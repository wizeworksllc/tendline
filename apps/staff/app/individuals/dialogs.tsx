"use client";

import { Button } from "@wizeworks/silicaui-react";
import { RENEWAL_REASON_MAX, type Authorization, type ClientDetail, type RenewalDraft, type RenewalRequest, type ServiceUnit, type StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, TextAreaField, DateTextField, TextField, picked } from "@/components/form-dialog";
import { fullName } from "@/lib/clients";
import { useWords } from "@/components/lang";
import { today } from "@/lib/format";
import { ConfirmButton } from "@/components/confirm-button";
import { initialFormState } from "@/lib/form-state";
import { changeAuthorization, createClient, markRenewal, removePlace, saveRenewalRequest, updateClient } from "./actions";

export interface CenterOption {
  id: string;
  label: string;
}

export const centerOptions = (centers: CenterOption[]) => Object.fromEntries(centers.map((c) => [c.id, c.label]));

/** CLIENT-01: the page's one primary action. Referrals will add clients too (REF-06). */
export function AddClientDialog({ centers, bcbas }: { centers: CenterOption[]; bcbas: StaffMember[] }) {
  const { t, terms } = useWords();
  const w = t.clients.dialogs;
  const k = t.clients.field;
  return (
    <FormDialog
      trigger={<Button color="primary">{w.addClient}</Button>}
      title={w.addTitle}
      description={w.addText}
      action={createClient}
      submitLabel={w.addClient}
      size="lg"
    >
      {(v) => (
        <>
          <input type="hidden" name="services-shown" value="1" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName} required maxLength={80} />
            <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName} required maxLength={80} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <DateTextField mode="type" label={k.dob} name="dob" defaultValue={v?.dob} required />
            <TextField label={k.uci} name="uci" defaultValue={v?.uci} mono maxLength={7} hint={w.uciHint} />
            <ChoiceField label={k.language} name="language" options={terms.language} defaultValue={v?.language ?? "en"} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={k.regionalCenter} name="regionalCenterId" options={centerOptions(centers)} defaultValue={v?.regionalCenterId ?? centers[0]?.id ?? ""} />
            <ChoiceField
              label={k.bcba}
              name="bcbaId"
              options={{ "": k.notAssignedYet, ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
              defaultValue={v?.bcbaId ?? ""}
            />
          </div>
          <CheckboxesField legend={k.services} name="services" options={terms.serviceLong} checked={v ? picked(v.services) : ["crisis"]} />
        </>
      )}
    </FormDialog>
  );
}

export function CoordinatorDialog({ client }: { client: ClientDetail }) {
  const { t } = useWords();
  const w = t.clients.dialogs;
  const k = t.clients.field;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editCoordinator}>{t.common.edit}</Button>}
      title={w.editCoordinator}
      description={w.coordinatorText(fullName(client), client.regionalCenter.shortName ?? client.regionalCenter.name)}
      action={updateClient.bind(null, client.id)}
      submitLabel={w.saveCoordinator}
      size="sm"
    >
      {(v) => (
        <>
          <TextField label={k.name} name="coordinatorName" defaultValue={v?.coordinatorName ?? client.coordinatorName} maxLength={120} />
          <TextField label={k.email} name="coordinatorEmail" defaultValue={v?.coordinatorEmail ?? client.coordinatorEmail} maxLength={200} />
          <TextField label={k.phone} name="coordinatorPhone" type="tel" defaultValue={v?.coordinatorPhone ?? client.coordinatorPhone} maxLength={40} />
        </>
      )}
    </FormDialog>
  );
}

export function TeamDialog({ client, bcbas }: { client: ClientDetail; bcbas: StaffMember[] }) {
  const { t } = useWords();
  const w = t.clients.dialogs;
  return (
    <FormDialog
      // A row action in the Team table: the same small button as every row action.
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editTeam}>{t.common.edit}</Button>}
      title={w.editTeam}
      description={w.teamText}
      action={updateClient.bind(null, client.id)}
      submitLabel={w.saveTeam}
      size="sm"
    >
      {(v) => (
        <ChoiceField
          label={t.clients.field.bcba}
          name="bcbaId"
          options={{ "": t.clients.field.notAssigned, ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
          defaultValue={v?.bcbaId ?? client.bcba?.id ?? ""}
        />
      )}
    </FormDialog>
  );
}

export interface ServiceOption {
  id: string;
  label: string;
  unit: ServiceUnit;
}

/** AUTH-07: the old version is kept as it was. Visits not yet billed move to the new one. */
export function ChangeTermsDialog({ clientId, auth }: { clientId: string; auth: Authorization }) {
  const { t, f } = useWords();
  const w = t.clients.dialogs;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.changeTerms}</Button>}
      title={w.changeTitle(auth.number)}
      description={w.changeText(auth.version + 1, auth.version)}
      action={changeAuthorization.bind(null, clientId, auth.id)}
      submitLabel={w.addVersion}
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.authNumber} name="number" defaultValue={v?.number ?? auth.number} required mono maxLength={30} />
            <TextField
              label={w.unitsAuthorized}
              name="unitsAuthorized"
              defaultValue={v?.unitsAuthorized ?? String(auth.unitsAuthorized)}
              required
              mono
              inputMode="decimal"
              hint={auth.unitsUsed > 0 ? w.unitsUsed(f.number(auth.unitsUsed, 2)) : w.unitsHint}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateTextField mode="pick" label={w.startDate} name="startDate" defaultValue={v?.startDate ?? auth.startDate} required />
            <DateTextField mode="pick" label={w.endDate} name="endDate" defaultValue={v?.endDate ?? auth.endDate} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/**
 * AUTH-06: write what to ask the Regional Center for, or change the draft.
 * A new request starts from the suggestion: the next period, at the rate used so far.
 */
export function RenewalRequestDialog({
  clientId,
  auth,
  center,
  draft,
  start,
  label,
  primary = false,
}: {
  clientId: string;
  auth: Authorization;
  center: string;
  /** The draft being changed; null for a new request. */
  draft: RenewalRequest | null;
  /** What a new request starts from. */
  start: RenewalDraft | null;
  label: string;
  primary?: boolean;
}) {
  const { t, f } = useWords();
  const w = t.clients.renewal;
  const units = draft?.units ?? start?.units ?? auth.unitsAuthorized;
  return (
    <FormDialog
      trigger={<Button color={primary ? "primary" : undefined}>{label}</Button>}
      title={w.writeTitle(auth.number)}
      description={w.writeText(center)}
      action={saveRenewalRequest.bind(null, clientId, auth.id)}
      submitLabel={w.save}
    >
      {(v) => (
        <>
          <TextField
            label={w.units}
            name="units"
            defaultValue={v?.units ?? String(units)}
            required
            mono
            inputMode="decimal"
            hint={start?.weeklyRate ? w.unitsHint(f.units(start.weeklyRate, auth.service.unit)) : undefined}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateTextField mode="pick" label={t.clients.dialogs.startDate} name="startDate" defaultValue={v?.startDate ?? draft?.startDate ?? start?.startDate} required />
            <DateTextField mode="pick" label={t.clients.dialogs.endDate} name="endDate" defaultValue={v?.endDate ?? draft?.endDate ?? start?.endDate} required />
          </div>
          <TextAreaField label={w.reason} name="reason" defaultValue={v?.reason ?? draft?.reason} maxLength={RENEWAL_REASON_MAX} required hint={w.reasonHint} rows={4} />
        </>
      )}
    </FormDialog>
  );
}

/** AUTH-06, D-54: the day staff sent the request themselves, or the day the Regional Center answered. */
export function RenewalDayDialog({ clientId, authId, requestId, step, center }: { clientId: string; authId: string; requestId: string; step: "sent" | "answered"; center: string }) {
  const { t } = useWords();
  const w = t.clients.renewal;
  const sent = step === "sent";
  return (
    <FormDialog
      trigger={<Button color={sent ? "primary" : undefined}>{sent ? w.markSent : w.recordAnswer}</Button>}
      title={sent ? w.sentTitle : w.answerTitle}
      description={sent ? w.sentText(center) : w.answerText}
      action={markRenewal.bind(null, clientId, authId, requestId, step)}
      submitLabel={sent ? w.markSent : w.recordAnswer}
      size="sm"
    >
      {(v) => <DateTextField mode="type" label={sent ? w.sentDay : w.answerDay} name="on" defaultValue={v?.on ?? today()} required />}
    </FormDialog>
  );
}

/** VISIT-03: take a community place off the individual. Check-ins there are flagged again. */
export function RemovePlaceButton({ clientId, place }: { clientId: string; place: { id: string; name: string } }) {
  const { t } = useWords();
  const w = t.clients.record;
  return (
    <ConfirmButton
      trigger={(open) => <Button size="sm" className="max-sm:min-h-11" onClick={open}>{w.removePlace}</Button>}
      title={w.removePlaceTitle(place.name)}
      lines={[
        { tone: "main", result: w.removePlaceResult, detail: w.removePlaceAgain },
        { tone: "none", result: w.removePlaceKept, detail: w.removePlaceKeptText },
      ]}
      confirmLabel={w.removePlace}
      pendingLabel={t.clients.field.removing}
      cancelLabel={w.removePlaceKeep}
      run={async () => (await removePlace(clientId, place.id, initialFormState, new FormData())).error}
    />
  );
}
