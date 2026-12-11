"use client";

import { useActionState, useState, useTransition } from "react";
import { Alert, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@wizeworks/silicaui-react";
import { ChevronDown } from "@tendline/ui/icons";
import type { Authorization, ClientDetail, ServiceUnit, StaffMember } from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, TextField, picked } from "@/components/form-dialog";
import { fullName } from "@/lib/clients";
import { words } from "@/lib/words";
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
  return (
    <FormDialog
      trigger={<Button color="primary">Add client</Button>}
      title="Add a client"
      description="The client's record. Authorizations are added on their page."
      action={createClient}
      submitLabel="Add client"
      size="lg"
    >
      {(v) => (
        <>
          <input type="hidden" name="services-shown" value="1" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" name="firstName" defaultValue={v?.firstName} required maxLength={80} />
            <TextField label="Last name" name="lastName" defaultValue={v?.lastName} required maxLength={80} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Date of birth" name="dob" type="date" defaultValue={v?.dob} required />
            <TextField label="UCI" name="uci" defaultValue={v?.uci} mono maxLength={7} hint="7 digits" />
            <ChoiceField label="Language" name="language" options={words.language} defaultValue={v?.language ?? "en"} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Regional Center" name="regionalCenterId" options={centerOptions(centers)} defaultValue={v?.regionalCenterId ?? centers[0]?.id ?? ""} />
            <ChoiceField
              label="BCBA"
              name="bcbaId"
              options={{ "": "Not assigned yet", ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
              defaultValue={v?.bcbaId ?? ""}
            />
          </div>
          <CheckboxesField legend="Services" name="services" options={words.serviceLong} checked={v ? picked(v.services) : ["crisis"]} />
        </>
      )}
    </FormDialog>
  );
}

export function EditProfileDialog({ client, centers, facilities }: { client: ClientDetail; centers: CenterOption[]; facilities: { id: string; name: string }[] }) {
  return (
    <FormDialog
      trigger={<Button aria-label="Edit profile">Edit</Button>}
      title="Edit profile"
      description={fullName(client)}
      action={updateClient.bind(null, client.id)}
      submitLabel="Save profile"
      size="lg"
    >
      {(v) => (
        <>
          <input type="hidden" name="services-shown" value="1" />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="First name" name="firstName" defaultValue={v?.firstName ?? client.firstName} required maxLength={80} />
            <TextField label="Last name" name="lastName" defaultValue={v?.lastName ?? client.lastName} required maxLength={80} />
            <TextField label="Goes by" name="preferredName" defaultValue={v?.preferredName ?? client.preferredName} maxLength={80} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Date of birth" name="dob" type="date" defaultValue={v?.dob ?? client.dob} required />
            <TextField label="UCI" name="uci" defaultValue={v?.uci ?? client.uci} mono maxLength={7} />
            <ChoiceField label="Language" name="language" options={words.language} defaultValue={v?.language ?? client.language} />
          </div>
          <TextField label="Address" name="addressLine" defaultValue={v?.addressLine ?? client.addressLine} maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <TextField label="City" name="city" defaultValue={v?.city ?? client.city} maxLength={80} />
            <TextField label="ZIP code" name="zip" defaultValue={v?.zip ?? client.zip} mono maxLength={10} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Regional Center" name="regionalCenterId" options={centerOptions(centers)} defaultValue={v?.regionalCenterId ?? client.regionalCenter.id} />
            {/* VISIT-10: a visit there checks in by the facility's address, with no card. */}
            <ChoiceField
              label="Facility"
              name="facilityId"
              options={{ "": "None", ...Object.fromEntries(facilities.map((f) => [f.id, f.name])) }}
              defaultValue={v?.facilityId ?? client.facility?.id ?? ""}
              hint="Where they live or spend the day, if it is a group home, day program or supported living site."
            />
          </div>
          <CheckboxesField legend="Services" name="services" options={words.serviceLong} checked={client.services} />
        </>
      )}
    </FormDialog>
  );
}

export function CoordinatorDialog({ client }: { client: ClientDetail }) {
  return (
    <FormDialog
      trigger={<Button aria-label="Edit Service Coordinator">Edit</Button>}
      title="Edit Service Coordinator"
      description={`${fullName(client)}'s coordinator at ${client.regionalCenter.shortName ?? client.regionalCenter.name}.`}
      action={updateClient.bind(null, client.id)}
      submitLabel="Save coordinator"
      size="sm"
    >
      {(v) => (
        <>
          <TextField label="Name" name="coordinatorName" defaultValue={v?.coordinatorName ?? client.coordinatorName} maxLength={120} />
          <TextField label="Email" name="coordinatorEmail" defaultValue={v?.coordinatorEmail ?? client.coordinatorEmail} maxLength={200} />
          <TextField label="Phone" name="coordinatorPhone" type="tel" defaultValue={v?.coordinatorPhone ?? client.coordinatorPhone} maxLength={40} />
        </>
      )}
    </FormDialog>
  );
}

export function TeamDialog({ client, bcbas }: { client: ClientDetail; bcbas: StaffMember[] }) {
  return (
    <FormDialog
      trigger={<Button aria-label="Edit care team">Edit</Button>}
      title="Edit care team"
      description="Team changes are kept in the audit log."
      action={updateClient.bind(null, client.id)}
      submitLabel="Save team"
      size="sm"
    >
      {(v) => (
        <ChoiceField
          label="BCBA"
          name="bcbaId"
          options={{ "": "Not assigned", ...Object.fromEntries(bcbas.map((b) => [b.id, b.name])) }}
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
  if (!services.length) {
    return (
      <Button disabled title="Add a vendored service to this Regional Center first">
        Add authorization
      </Button>
    );
  }
  return (
    <FormDialog
      trigger={<Button>Add authorization</Button>}
      title="Add an authorization"
      description={`Copy it from the ${client.regionalCenter.shortName ?? "Regional Center"} purchase of service. If the terms change later, add a new version; this one is kept as it is.`}
      action={addAuthorization.bind(null, client.id)}
      submitLabel="Add authorization"
    >
      {(v) => (
        <>
          <ChoiceField
            label="Service"
            name="vendorServiceId"
            options={Object.fromEntries(services.map((s) => [s.id, s.label]))}
            defaultValue={v?.vendorServiceId ?? services[0]!.id}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Authorization number" name="number" defaultValue={v?.number} required mono maxLength={30} />
            <TextField label="Units authorized" name="unitsAuthorized" defaultValue={v?.unitsAuthorized} required mono inputMode="decimal" hint="In the service's unit" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Start date" name="startDate" type="date" defaultValue={v?.startDate ?? today()} required />
            <TextField label="End date" name="endDate" type="date" defaultValue={v?.endDate} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** AUTH-07: the old version is kept as it was. Visits not yet billed move to the new one. */
export function ChangeTermsDialog({ clientId, auth }: { clientId: string; auth: Authorization }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Change terms</Button>}
      title={`Change authorization ${auth.number}`}
      description={`This adds version ${auth.version + 1}. Version ${auth.version} ends and stays on the record as it was. Visits not yet billed move to the new version.`}
      action={changeAuthorization.bind(null, clientId, auth.id)}
      submitLabel={`Add version ${auth.version + 1}`}
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Authorization number" name="number" defaultValue={v?.number ?? auth.number} required mono maxLength={30} />
            <TextField
              label="Units authorized"
              name="unitsAuthorized"
              defaultValue={v?.unitsAuthorized ?? String(auth.unitsAuthorized)}
              required
              mono
              inputMode="decimal"
              hint={auth.unitsUsed > 0 ? `${auth.unitsUsed} already used` : "In the service's unit"}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Start date" name="startDate" type="date" defaultValue={v?.startDate ?? auth.startDate} required />
            <TextField label="End date" name="endDate" type="date" defaultValue={v?.endDate ?? auth.endDate} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** AUTH-06 */
export function RenewalButton({ clientId, authId }: { clientId: string; authId: string }) {
  const [state, action, pending] = useActionState(requestRenewal.bind(null, clientId, authId), initialFormState);
  return (
    <form action={action}>
      <Button type="submit" size="sm" loading={pending}>Request renewal</Button>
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
            Change status
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {client.status !== "active" && <DropdownMenuItem onClick={() => change("active")}>Make active</DropdownMenuItem>}
          {client.status === "active" && <DropdownMenuItem onClick={() => change("on_hold")}>Put on hold</DropdownMenuItem>}
          {client.status !== "discharged" && (
            <DropdownMenuItem onClick={() => setConfirming(true)}>Discharge…</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
      <FormDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Discharge ${fullName(client)}?`}
        description="Their open authorizations end today and their card stops working at once. The record is kept, and they can be made active again with a new card."
        action={set}
        submitLabel="Discharge"
        size="sm"
      >
        {() => <input type="hidden" name="status" value="discharged" />}
      </FormDialog>
    </>
  );
}
