"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { Facility } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { addFacility, updateFacility } from "./actions";

type Customers = { id: string; name: string }[];

function FacilityFields({ v, f, customers, radius }: { v: Record<string, string> | null; f?: Facility; customers: Customers; radius: number }) {
  const { t, terms } = useWords();
  const s = t.settings;
  const w = s.facilities;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_minmax(0,13rem)]">
        <TextField label={s.name} name="name" defaultValue={v?.name ?? f?.name} required maxLength={200} />
        <ChoiceField label={w.kindOfPlace} name="type" options={terms.facilityType} defaultValue={v?.type ?? f?.type ?? "group_home"} />
      </div>
      <TextField label={w.street} name="addressLine" defaultValue={v?.addressLine ?? f?.addressLine} required maxLength={200} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_minmax(0,9rem)]">
        <TextField label={w.city} name="city" defaultValue={v?.city ?? f?.city} required maxLength={100} />
        <TextField label={w.zip} name="zip" defaultValue={v?.zip ?? f?.zip} required maxLength={10} inputMode="numeric" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={s.phone} name="phone" type="tel" defaultValue={v?.phone ?? f?.phone} maxLength={20} />
        <TextField
          label={w.distance}
          name="radiusMeters"
          defaultValue={v?.radiusMeters ?? (f?.radiusMeters != null ? String(f.radiusMeters) : "")}
          inputMode="numeric"
          maxLength={5}
          hint={w.distanceHint(radius)}
        />
      </div>
      {customers.length > 0 && (
        <ChoiceField
          label={w.billedFor}
          name="customerId"
          options={{ "": w.notBilled, ...Object.fromEntries(customers.map((c) => [c.id, c.name])) }}
          defaultValue={v?.customerId ?? f?.customer?.id ?? ""}
          hint={w.billedForHint}
        />
      )}
      {f && (
        <ChoiceField
          label={s.status}
          name="active"
          options={{ true: w.activeOption, false: w.inactiveOption }}
          defaultValue={v?.active ?? String(f.active)}
        />
      )}
    </>
  );
}

/** VISIT-10: add a group home, day program or supported living site. */
export function AddFacilityDialog({ customers, radius }: { customers: Customers; radius: number }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog trigger={<Button color="primary">{w.add}</Button>} title={w.addTitle} description={w.about} action={addFacility} submitLabel={w.add} size="lg">
      {(v) => <FacilityFields v={v} customers={customers} radius={radius} />}
    </FormDialog>
  );
}

export function EditFacilityDialog({ facility, customers, radius }: { facility: Facility; customers: Customers; radius: number }) {
  const { t } = useWords();
  const s = t.settings;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={s.editNamed(facility.name)}>{t.common.edit}</Button>}
      title={s.editNamed(facility.name)}
      description={s.facilities.about}
      action={updateFacility.bind(null, facility.id)}
      submitLabel={t.common.save}
      size="lg"
    >
      {(v) => <FacilityFields v={v} f={facility} customers={customers} radius={radius} />}
    </FormDialog>
  );
}
