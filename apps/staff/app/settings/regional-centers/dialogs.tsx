"use client";

import { useActionState } from "react";
import { Alert, Button, Card, Fieldset, FieldsetLegend, List, ListRow, Table } from "@wizeworks/silicaui-react";
import type { RegionalCenter, RegionalCenterDetail, VendorService } from "@tendline/contracts";
import {
  addRate,
  addVendorService,
  createRegionalCenter,
  removeRate,
  updateRegionalCenter,
} from "./actions";
import { ChoiceField, FormDialog, TextAreaField, TextField, ViewDialog } from "@/components/form-dialog";
import { dollars, formatDay, today } from "@/lib/format";
import { words } from "@/lib/words";
import { initialFormState } from "@/lib/form-state";


/** The page's one primary action. */
export function AddCenterDialog() {
  return (
    <FormDialog
      trigger={<Button color="primary">Add Regional Center</Button>}
      title="Add a Regional Center"
      description="Add each center the agency is vendored with. Services and rates are added on its page."
      action={createRegionalCenter}
      submitLabel="Add Regional Center"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <TextField label="Name" name="name" defaultValue={v?.name} required maxLength={200} />
            <TextField label="Short name" name="shortName" defaultValue={v?.shortName} mono maxLength={20} />
          </div>
          <TextField
            label="Counties served"
            name="counties"
            defaultValue={v?.counties}
            hint="Separate with commas, for example: Fresno, Kings, Tulare"
          />
          <ChoiceField label="Invoice" name="invoiceMethod" options={words.invoiceMethod} defaultValue={v?.invoiceMethod ?? "ebilling"} />
        </>
      )}
    </FormDialog>
  );
}

export function EditDetailsDialog({ center }: { center: RegionalCenter }) {
  return (
    <FormDialog
      trigger={<Button>Edit details</Button>}
      title="Edit details"
      description={center.name}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel="Save details"
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <TextField label="Name" name="name" defaultValue={v?.name ?? center.name} required maxLength={200} />
            <TextField label="Short name" name="shortName" defaultValue={v?.shortName ?? center.shortName} mono maxLength={20} />
          </div>
          <TextField
            label="Counties served"
            name="counties"
            defaultValue={v?.counties ?? center.counties.join(", ")}
            hint="Separate with commas"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Invoice" name="invoiceMethod" options={words.invoiceMethod} defaultValue={v?.invoiceMethod ?? center.invoiceMethod} />
            <ChoiceField label="Worksheet grouped by" name="worksheetGrouping" options={words.grouping} defaultValue={v?.worksheetGrouping ?? center.worksheetGrouping} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Unit rounding" name="unitRounding" options={words.rounding} defaultValue={v?.unitRounding ?? center.unitRounding} />
            <TextField
              label="Layout checked against a sample on"
              name="layoutCheckedOn"
              type="date"
              defaultValue={v?.layoutCheckedOn ?? center.layoutCheckedOn}
              hint="Leave empty until the worksheet matches a real invoice"
            />
          </div>
        </>
      )}
    </FormDialog>
  );
}

export function ContactsDialog({ center }: { center: RegionalCenter }) {
  return (
    <FormDialog
      trigger={<Button>Edit</Button>}
      title="Edit contacts"
      description={`The vendor services contact at ${center.shortName ?? center.name}.`}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel="Save contacts"
      size="sm"
    >
      {(v) => (
        <>
          <TextField label="Name" name="vendorContactName" defaultValue={v?.vendorContactName ?? center.vendorContactName} maxLength={120} />
          <TextField label="Phone" name="vendorContactPhone" type="tel" defaultValue={v?.vendorContactPhone ?? center.vendorContactPhone} maxLength={40} />
        </>
      )}
    </FormDialog>
  );
}

export function AddServiceDialog({ center }: { center: RegionalCenter }) {
  return (
    <FormDialog
      trigger={<Button>Add service</Button>}
      title="Add a vendored service"
      description={`A service ${center.shortName ?? center.name} authorizes, with the codes on its authorizations.`}
      action={addVendorService.bind(null, center.id)}
      submitLabel="Add service"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Service" name="name" defaultValue={v?.name} required maxLength={120} />
            <ChoiceField label="Kind" name="kind" options={words.serviceLong} defaultValue={v?.kind ?? "fbs"} hint="Picks the session note template" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Vendor no." name="vendorNumber" defaultValue={v?.vendorNumber} required mono maxLength={20} />
            <TextField label="Service code" name="serviceCode" defaultValue={v?.serviceCode} required mono maxLength={20} />
            <TextField label="Sub-code" name="subCode" defaultValue={v?.subCode} mono maxLength={10} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <ChoiceField label="Unit" name="unit" options={words.unit} defaultValue={v?.unit ?? "hour"} />
            <TextField label="Rate ($)" name="rate" defaultValue={v?.rate} required mono inputMode="decimal" />
            <TextField label="Starts on" name="effectiveFrom" type="date" defaultValue={v?.effectiveFrom ?? today()} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** A service's rates: every rate it has had, and a form for the next one. Opened from the service name. */
export function RatesDialog({ service }: { service: VendorService }) {
  const codes = [`vendor no. ${service.vendorNumber}`, `service code ${service.serviceCode}`];
  if (service.subCode) codes.push(`sub-code ${service.subCode}`);
  return (
    <FormDialog
      trigger={
        <button type="button" className="link link-hover text-left">
          {service.name}
        </button>
      }
      title={`${service.name} rates`}
      description={`Per ${words.unit[service.unit].toLowerCase()}, on ${codes.join(", ")}.`}
      action={addRate.bind(null, service.id)}
      submitLabel="Add rate"
      before={<RateHistory service={service} />}
    >
      {(v) => (
        <Fieldset className="flex flex-col gap-4">
          <FieldsetLegend>Add a rate</FieldsetLegend>
          <p className="text-secondary">
            Add a rate with the date it starts. Visits before that date keep the earlier rate.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="New rate ($)" name="rate" defaultValue={v?.rate} required mono inputMode="decimal" />
            <TextField label="Starts on" name="effectiveFrom" type="date" defaultValue={v?.effectiveFrom} required />
          </div>
        </Fieldset>
      )}
    </FormDialog>
  );
}

function RateHistory({ service }: { service: VendorService }) {
  return (
    <Card>
      <Table size="sm">
        <thead>
          <tr>
            <th scope="col">Starts</th>
            <th scope="col" className="text-right">Rate</th>
            <th scope="col">Status</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {service.rates.map((r) => {
            const current = service.currentRate;
            const status =
              r.id === current?.id ? "In effect" : !current || r.effectiveFrom > current.effectiveFrom ? "Not started" : "Ended";
            return (
              <tr key={r.id}>
                <td>{formatDay(r.effectiveFrom)}</td>
                <td className="text-right font-mono">{dollars(r.rateCents)}</td>
                <td className="text-secondary">{status}</td>
                <td className="text-right">
                  {status === "Not started" && <RemoveRate serviceId={service.id} rateId={r.id} />}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Card>
  );
}

function RemoveRate({ serviceId, rateId }: { serviceId: string; rateId: string }) {
  const [state, action, pending] = useActionState(removeRate.bind(null, serviceId, rateId), initialFormState);
  return (
    <form action={action}>
      <Button type="submit" variant="ghost" size="sm" loading={pending}>Remove</Button>
      {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
    </form>
  );
}


/** Notes for billing, shown on this center's worksheet. Edited in a dialog like every other field. */
export function NotesDialog({ center }: { center: RegionalCenter }) {
  return (
    <FormDialog
      trigger={<Button aria-label="Edit notes for billing">Edit</Button>}
      title="Notes for billing"
      description={`Shown to billing staff on the ${center.shortName ?? center.name} worksheet. No client details.`}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel="Save notes"
    >
      {(v) => <TextAreaField label="Notes" name="ebillingNotes" defaultValue={v?.ebillingNotes ?? center.ebillingNotes} maxLength={2000} />}
    </FormDialog>
  );
}

/** The Service Coordinators named on this center's active clients. They change in each client's record. */
export function CoordinatorsDialog({ center }: { center: RegionalCenterDetail }) {
  const n = center.coordinators.length;
  return (
    <ViewDialog
      trigger={<button type="button" className="link link-primary">{n} on file</button>}
      title={`${center.shortName ?? center.name} Service Coordinators`}
      description="From the active clients' records. Change a coordinator in the client's record."
    >
      <List>
        {center.coordinators.map((c) => (
          <ListRow key={c.name} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-2.5">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">{c.name}</span>
              {c.email && <a href={`mailto:${c.email}`} className="link link-primary break-all">{c.email}</a>}
              {c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">{c.phone}</a>}
            </span>
            <span className="text-secondary tabular-nums">{c.clients} {c.clients === 1 ? "client" : "clients"}</span>
          </ListRow>
        ))}
      </List>
    </ViewDialog>
  );
}
