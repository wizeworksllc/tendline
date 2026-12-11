"use client";

import { useActionState, useState, useTransition } from "react";
import { Alert, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { ChevronDown } from "@tendline/ui/icons";
import type { Authorization, ClientDetail, ServiceUnit, StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, TextField, picked } from "@/components/form-dialog";
import { fullName } from "@/lib/clients";
import { useWords } from "@/components/lang";
import { today } from "@/lib/format";
import { initialFormState } from "@/lib/form-state";
import { addAuthorization, changeAuthorization, createClient, requestRenewal, updateClient } from "./actions";

export interface CenterOption {
  id: string;
  label: string;
}

const centerOptions = (centers: CenterOption[]) => Object.fromEntries(centers.map((c) => [c.id, c.label]));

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
            <TextField label={k.dob} name="dob" type="date" defaultValue={v?.dob} required />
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

export function EditProfileDialog({ client, centers, facilities }: { client: ClientDetail; centers: CenterOption[]; facilities: { id: string; name: string }[] }) {
  const { t, terms } = useWords();
  const w = t.clients.dialogs;
  const k = t.clients.field;
  return (
    <FormDialog
      trigger={<Button aria-label={w.editProfile}>{t.common.edit}</Button>}
      title={w.editProfile}
      description={fullName(client)}
      action={updateClient.bind(null, client.id)}
      submitLabel={w.saveProfile}
      size="lg"
    >
      {(v) => (
        <>
          <input type="hidden" name="services-shown" value="1" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={k.firstName} name="firstName" defaultValue={v?.firstName ?? client.firstName} required maxLength={80} />
            <TextField label={k.lastName} name="lastName" defaultValue={v?.lastName ?? client.lastName} required maxLength={80} />
            <TextField label={w.goesBy} name="preferredName" defaultValue={v?.preferredName ?? client.preferredName} maxLength={80} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={k.dob} name="dob" type="date" defaultValue={v?.dob ?? client.dob} required />
            <TextField label={k.uci} name="uci" defaultValue={v?.uci ?? client.uci} mono maxLength={7} />
            <ChoiceField label={k.language} name="language" options={terms.language} defaultValue={v?.language ?? client.language} />
          </div>
          <TextField label={k.address} name="addressLine" defaultValue={v?.addressLine ?? client.addressLine} maxLength={200} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <TextField label={k.city} name="city" defaultValue={v?.city ?? client.city} maxLength={80} />
            <TextField label={k.zip} name="zip" defaultValue={v?.zip ?? client.zip} mono maxLength={10} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={k.regionalCenter} name="regionalCenterId" options={centerOptions(centers)} defaultValue={v?.regionalCenterId ?? client.regionalCenter.id} />
            {/* VISIT-10: a visit there checks in by the facility's address, with no card. */}
            <ChoiceField
              label={k.facility}
              name="facilityId"
              options={{ "": t.common.none, ...Object.fromEntries(facilities.map((f) => [f.id, f.name])) }}
              defaultValue={v?.facilityId ?? client.facility?.id ?? ""}
              hint={w.facilityHint}
            />
          </div>
          <CheckboxesField legend={k.services} name="services" options={terms.serviceLong} checked={client.services} />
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
      trigger={<Button aria-label={w.editCoordinator}>{t.common.edit}</Button>}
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
      trigger={<Button aria-label={w.editTeam}>{t.common.edit}</Button>}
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

/** AUTH-01: services are limited to the client's Regional Center (AUTH-02). */
export function AddAuthorizationDialog({ client, services }: { client: ClientDetail; services: ServiceOption[] }) {
  const { t } = useWords();
  const w = t.clients.dialogs;
  const k = t.clients.field;
  if (!services.length) {
    return (
      <Button disabled title={w.needsService}>
        {w.addAuthorization}
      </Button>
    );
  }
  return (
    <FormDialog
      trigger={<Button>{w.addAuthorization}</Button>}
      title={w.addAuthorizationTitle}
      description={w.addAuthorizationText(client.regionalCenter.shortName ?? k.regionalCenter)}
      action={addAuthorization.bind(null, client.id)}
      submitLabel={w.addAuthorization}
    >
      {(v) => (
        <>
          <ChoiceField
            label={k.service}
            name="vendorServiceId"
            options={Object.fromEntries(services.map((s) => [s.id, s.label]))}
            defaultValue={v?.vendorServiceId ?? services[0]!.id}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.authNumber} name="number" defaultValue={v?.number} required mono maxLength={30} />
            <TextField label={w.unitsAuthorized} name="unitsAuthorized" defaultValue={v?.unitsAuthorized} required mono inputMode="decimal" hint={w.unitsHint} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.startDate} name="startDate" type="date" defaultValue={v?.startDate ?? today()} required />
            <TextField label={w.endDate} name="endDate" type="date" defaultValue={v?.endDate} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** AUTH-07: the old version is kept as it was. Visits not yet billed move to the new one. */
export function ChangeTermsDialog({ clientId, auth }: { clientId: string; auth: Authorization }) {
  const { t, f } = useWords();
  const w = t.clients.dialogs;
  return (
    <FormDialog
      trigger={<Button size="sm">{w.changeTerms}</Button>}
      title={w.changeTitle(auth.number)}
      description={w.changeText(auth.version + 1, auth.version)}
      action={changeAuthorization.bind(null, clientId, auth.id)}
      submitLabel={w.addVersion(auth.version + 1)}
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
            <TextField label={w.startDate} name="startDate" type="date" defaultValue={v?.startDate ?? auth.startDate} required />
            <TextField label={w.endDate} name="endDate" type="date" defaultValue={v?.endDate ?? auth.endDate} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** AUTH-06 */
export function RenewalButton({ clientId, authId }: { clientId: string; authId: string }) {
  const { t } = useWords();
  const [state, action, pending] = useActionState(requestRenewal.bind(null, clientId, authId), initialFormState);
  return (
    <form action={action}>
      <Button type="submit" size="sm" loading={pending}>{t.clients.dialogs.requestRenewal}</Button>
      {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
    </form>
  );
}

/**
 * Put on hold, discharge, or make active again (CLIENT-06), from one menu so the
 * header keeps a single button. Discharge asks first: it ends every
 * open authorization.
 */
export function StatusMenu({ client }: { client: ClientDetail }) {
  const { t } = useWords();
  const w = t.clients.dialogs;
  const set = updateClient.bind(null, client.id);
  const [state, formAction, pending] = useActionState(set, initialFormState);
  const [, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const change = (status: string) => {
    const form = new FormData();
    form.set("status", status);
    startTransition(() => formAction(form));
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger>
          <Button loading={pending}>
            {w.changeStatus}
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {client.status !== "active" && <DropdownMenuItem onClick={() => change("active")}>{w.makeActive}</DropdownMenuItem>}
          {client.status === "active" && <DropdownMenuItem onClick={() => change("on_hold")}>{w.putOnHold}</DropdownMenuItem>}
          {client.status !== "discharged" && (
            <DropdownMenuItem onClick={() => setConfirming(true)}>{w.discharge}</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
      <FormDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={w.dischargeTitle(fullName(client))}
        description={w.dischargeText}
        action={set}
        submitLabel={w.dischargeSubmit}
        size="sm"
      >
        {() => <input type="hidden" name="status" value="discharged" />}
      </FormDialog>
    </>
  );
}
