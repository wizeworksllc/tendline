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
import { ChoiceField, FormDialog, TextAreaField, DateTextField, TextField, ViewDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { dollars, today } from "@/lib/format";
import { initialFormState } from "@/lib/form-state";
import { guardAction } from "@tendline/ui/app-updated";


/** The page's one primary action. */
export function AddCenterDialog() {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.centers;
  return (
    <FormDialog
      trigger={<Button color="primary">{w.add}</Button>}
      title={w.addTitle}
      description={w.addText}
      action={createRegionalCenter}
      submitLabel={w.add}
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <TextField label={s.name} name="name" defaultValue={v?.name} required maxLength={200} />
            <TextField label={w.shortName} name="shortName" defaultValue={v?.shortName} mono maxLength={20} />
          </div>
          <TextField label={w.counties} name="counties" defaultValue={v?.counties} hint={w.countiesHint} />
          <ChoiceField label={w.invoice} name="invoiceMethod" options={terms.invoiceMethod} defaultValue={v?.invoiceMethod ?? "ebilling"} />
        </>
      )}
    </FormDialog>
  );
}

export function EditDetailsDialog({ center }: { center: RegionalCenter }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.centers;
  return (
    <FormDialog
      trigger={<Button>{w.editDetails}</Button>}
      title={w.editDetails}
      description={center.name}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel={w.saveDetails}
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <TextField label={s.name} name="name" defaultValue={v?.name ?? center.name} required maxLength={200} />
            <TextField label={w.shortName} name="shortName" defaultValue={v?.shortName ?? center.shortName} mono maxLength={20} />
          </div>
          <TextField label={w.counties} name="counties" defaultValue={v?.counties ?? center.counties.join(", ")} hint={w.countiesHintShort} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={w.invoice} name="invoiceMethod" options={terms.invoiceMethod} defaultValue={v?.invoiceMethod ?? center.invoiceMethod} />
            <ChoiceField label={w.groupedByLabel} name="worksheetGrouping" options={terms.grouping} defaultValue={v?.worksheetGrouping ?? center.worksheetGrouping} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={w.unitRounding} name="unitRounding" options={terms.rounding} defaultValue={v?.unitRounding ?? center.unitRounding} />
            <DateTextField mode="type"
              label={w.layoutCheckedOn}
              name="layoutCheckedOn"
              defaultValue={v?.layoutCheckedOn ?? center.layoutCheckedOn}
              hint={w.layoutCheckedHint}
            />
          </div>
        </>
      )}
    </FormDialog>
  );
}

export function ContactsDialog({ center }: { center: RegionalCenter }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.centers;
  return (
    <FormDialog
      trigger={<Button>{t.common.edit}</Button>}
      title={w.editContacts}
      description={w.contactsText(center.shortName ?? center.name)}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel={w.saveContacts}
      size="sm"
    >
      {(v) => (
        <>
          <TextField label={s.name} name="vendorContactName" defaultValue={v?.vendorContactName ?? center.vendorContactName} maxLength={120} />
          <TextField label={s.phone} name="vendorContactPhone" type="tel" defaultValue={v?.vendorContactPhone ?? center.vendorContactPhone} maxLength={40} />
        </>
      )}
    </FormDialog>
  );
}

/** D-102: where the center takes special incident reports. */
export function SirContactsDialog({ center }: { center: RegionalCenter }) {
  const { t } = useWords();
  const w = t.settings.centers;
  return (
    <FormDialog
      trigger={<Button>{t.common.edit}</Button>}
      title={w.editSir}
      description={w.sirText(center.shortName ?? center.name)}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel={t.common.save}
      size="sm"
    >
      {(v) => (
        <>
          <TextField label={w.sirPhone} name="sirPhone" type="tel" defaultValue={v?.sirPhone ?? center.sirPhone} maxLength={40} />
          <TextField label={w.sirFax} name="sirFax" type="tel" defaultValue={v?.sirFax ?? center.sirFax} maxLength={40} />
          <TextField label={w.sirFormUrl} name="sirFormUrl" defaultValue={v?.sirFormUrl ?? center.sirFormUrl} hint={w.sirFormHint} maxLength={500} />
        </>
      )}
    </FormDialog>
  );
}

export function AddServiceDialog({ center }: { center: RegionalCenter }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.centers;
  return (
    <FormDialog
      trigger={<Button>{w.addService}</Button>}
      title={w.addServiceTitle}
      description={w.addServiceText(center.shortName ?? center.name)}
      action={addVendorService.bind(null, center.id)}
      submitLabel={w.addService}
    >
      {(v) => (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={s.service} name="name" defaultValue={v?.name} required maxLength={120} />
            <ChoiceField label={w.kind} name="kind" options={terms.serviceLong} defaultValue={v?.kind ?? "fbs"} hint={w.kindHint} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label={w.vendorNo} name="vendorNumber" defaultValue={v?.vendorNumber} required mono maxLength={20} />
            <TextField label={w.serviceCode} name="serviceCode" defaultValue={v?.serviceCode} required mono maxLength={20} />
            <TextField label={w.subCode} name="subCode" defaultValue={v?.subCode} mono maxLength={10} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ChoiceField label={w.unit} name="unit" options={terms.unit} defaultValue={v?.unit ?? "hour"} />
            <TextField label={w.rateDollars} name="rate" defaultValue={v?.rate} required mono inputMode="decimal" />
            <DateTextField mode="pick" label={s.startsOn} name="effectiveFrom" defaultValue={v?.effectiveFrom ?? today()} required />
          </div>
        </>
      )}
    </FormDialog>
  );
}

/** A service's rates: every rate it has had and, for those who change settings, a form for the next one. Opened from the service name. */
export function RatesDialog({ service, canEdit }: { service: VendorService; canEdit: boolean }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.centers;
  const codes = [w.codeVendor(service.vendorNumber), w.codeService(service.serviceCode)];
  if (service.subCode) codes.push(w.codeSub(service.subCode));
  const frame = {
    // A link at rest, not only on hover: on a phone there is no hover to find it by.
    trigger: <button type="button" className="link text-left">{service.name}</button>,
    title: w.ratesTitle(service.name),
    description: w.ratesText(terms.unit[service.unit], codes.join(", ")),
  };
  if (!canEdit) return <ViewDialog {...frame}><RateHistory service={service} canEdit={false} /></ViewDialog>;
  return (
    <FormDialog
      {...frame}
      action={addRate.bind(null, service.id)}
      submitLabel={w.addRate}
      before={<RateHistory service={service} canEdit />}
    >
      {(v) => (
        <Fieldset className="flex flex-col gap-4">
          <FieldsetLegend>{w.addARate}</FieldsetLegend>
          <p className="text-secondary">{w.addRateText}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.newRate} name="rate" defaultValue={v?.rate} required mono inputMode="decimal" />
            <DateTextField mode="pick" label={s.startsOn} name="effectiveFrom" defaultValue={v?.effectiveFrom} required />
          </div>
        </Fieldset>
      )}
    </FormDialog>
  );
}

function RateHistory({ service, canEdit }: { service: VendorService; canEdit: boolean }) {
  const { t, f } = useWords();
  const s = t.settings;
  const states = t.shared.authorization;
  return (
    <Card>
      <Table size="sm">
        <thead>
          <tr>
            <th scope="col">{s.starts}</th>
            <th scope="col" className="text-right">{s.rate}</th>
            <th scope="col">{s.status}</th>
            <th scope="col"><span className="sr-only">{s.actions}</span></th>
          </tr>
        </thead>
        <tbody>
          {service.rates.map((r) => {
            const current = service.currentRate;
            const state = r.id === current?.id ? "inEffect" : !current || r.effectiveFrom > current.effectiveFrom ? "notStarted" : "ended";
            return (
              <tr key={r.id}>
                <td>{f.date(r.effectiveFrom)}</td>
                <td className="text-right font-mono">{dollars(r.rateCents)}</td>
                <td className="text-secondary">{states[state]}</td>
                <td className="text-right">
                  {/* Until a month is invoiced at it, a rate is a typing mistake waiting to be fixed. */}
                  {canEdit && !r.invoiced && <RemoveRate serviceId={service.id} rateId={r.id} />}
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
  const { t } = useWords();
  const [state, action, pending] = useActionState(guardAction(removeRate.bind(null, serviceId, rateId)), initialFormState);
  return (
    <form action={action}>
      <Button type="submit" size="sm" className="max-sm:min-h-11" loading={pending}>{t.common.remove}</Button>
      {state.error && <Alert role="alert" color="error" variant="soft" className="basis-full">{state.error}</Alert>}
    </form>
  );
}


/** Notes for billing, shown on this center's worksheet. Edited in a dialog like every other field. */
export function NotesDialog({ center }: { center: RegionalCenter }) {
  const { t } = useWords();
  const w = t.settings.centers;
  return (
    <FormDialog
      trigger={<Button aria-label={w.editNotes}>{t.common.edit}</Button>}
      title={w.notes}
      description={w.notesText(center.shortName ?? center.name)}
      action={updateRegionalCenter.bind(null, center.id)}
      submitLabel={w.saveNotes}
    >
      {(v) => <TextAreaField label={w.notesLabel} name="ebillingNotes" defaultValue={v?.ebillingNotes ?? center.ebillingNotes} maxLength={2000} />}
    </FormDialog>
  );
}

/** The Service Coordinators named on this center's active clients. They change in each client's record. */
export function CoordinatorsDialog({ center }: { center: RegionalCenterDetail }) {
  const { t } = useWords();
  const w = t.settings.centers;
  const n = center.coordinators.length;
  return (
    <ViewDialog
      trigger={<button type="button" className="link link-primary">{w.onFile(n)}</button>}
      title={w.coordinatorsTitle(center.shortName ?? center.name)}
      description={w.coordinatorsText}
    >
      <List>
        {center.coordinators.map((c) => (
          <ListRow key={c.name} className="flex-wrap items-start justify-between gap-x-4 gap-y-1 px-0 py-2.5">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">{c.name}</span>
              {c.email && <a href={`mailto:${c.email}`} className="link link-primary break-all">{c.email}</a>}
              {c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="link link-primary whitespace-nowrap">{c.phone}</a>}
            </span>
            <span className="text-secondary tabular-nums">{w.clients(c.clients)}</span>
          </ListRow>
        ))}
      </List>
    </ViewDialog>
  );
}
