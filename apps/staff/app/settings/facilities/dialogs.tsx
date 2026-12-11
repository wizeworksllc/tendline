"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { Facility } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { addFacility, updateFacility } from "./actions";

type Customers = { id: string; name: string }[];

function FacilityFields({ v, f, customers, radius }: { v: Record<string, string> | null; f?: Facility; customers: Customers; radius: number }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[1fr_minmax(0,13rem)]">
        <TextField label="Name" name="name" defaultValue={v?.name ?? f?.name} required maxLength={200} />
        <ChoiceField label="Kind of place" name="type" options={words.facilityType} defaultValue={v?.type ?? f?.type ?? "group_home"} />
      </div>
      <TextField label="Street address" name="addressLine" defaultValue={v?.addressLine ?? f?.addressLine} required maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-[1fr_minmax(0,9rem)]">
        <TextField label="City" name="city" defaultValue={v?.city ?? f?.city} required maxLength={100} />
        <TextField label="ZIP code" name="zip" defaultValue={v?.zip ?? f?.zip} required maxLength={10} inputMode="numeric" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Phone" name="phone" type="tel" defaultValue={v?.phone ?? f?.phone} maxLength={20} />
        <TextField
          label="Check-in distance (meters)"
          name="radiusMeters"
          defaultValue={v?.radiusMeters ?? (f?.radiusMeters != null ? String(f.radiusMeters) : "")}
          inputMode="numeric"
          maxLength={5}
          hint={`Empty uses the agency's ${radius} m. A large campus may need more.`}
        />
      </div>
      {customers.length > 0 && (
        <ChoiceField
          label="Billed for training as"
          name="customerId"
          options={{ "": "Not billed directly", ...Object.fromEntries(customers.map((c) => [c.id, c.name])) }}
          defaultValue={v?.customerId ?? f?.customer?.id ?? ""}
          hint="The private-pay customer that pays for staff training here."
        />
      )}
      {f && (
        <ChoiceField
          label="Status"
          name="active"
          options={{ true: "Active: clients and visits can name it", false: "Inactive: kept on old visits only" }}
          defaultValue={v?.active ?? String(f.active)}
        />
      )}
    </>
  );
}

const ABOUT = "Visits here check in with no client card. The phone's location is checked against this address.";

/** VISIT-10: add a group home, day program or supported living site. */
export function AddFacilityDialog({ customers, radius }: { customers: Customers; radius: number }) {
  return (
    <FormDialog trigger={<Button color="primary">Add facility</Button>} title="Add a facility" description={ABOUT} action={addFacility} submitLabel="Add facility" size="lg">
      {(v) => <FacilityFields v={v} customers={customers} radius={radius} />}
    </FormDialog>
  );
}

export function EditFacilityDialog({ facility, customers, radius }: { facility: Facility; customers: Customers; radius: number }) {
  return (
    <FormDialog
      trigger={<Button size="sm" aria-label={`Edit ${facility.name}`}>Edit</Button>}
      title={`Edit ${facility.name}`}
      description={ABOUT}
      action={updateFacility.bind(null, facility.id)}
      submitLabel="Save"
      size="lg"
    >
      {(v) => <FacilityFields v={v} f={facility} customers={customers} radius={radius} />}
    </FormDialog>
  );
}
