"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { AgencyRules, MileageRate } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { formatDay, perMileDollars } from "@/lib/format";
import { words } from "@/lib/words";
import { addMileageRate, removeMileageRate, updateMileageRules } from "./actions";

/** EXP-04: a new rate per mile. The agency's first rate can start any day; later ones start after today. */
export function AddRateDialog({ first }: { first: boolean }) {
  return (
    <FormDialog
      trigger={<Button>{first ? "Set rate" : "Add rate"}</Button>}
      title={first ? "Set the rate per mile" : "Add a rate per mile"}
      description={
        first
          ? "Mileage is paid at this rate from the day it starts."
          : "The new rate starts after today. Visits before it keep the rate on their date."
      }
      action={addMileageRate}
      submitLabel={first ? "Set rate" : "Add rate"}
    >
      {(v) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Rate per mile ($)" name="rate" defaultValue={v?.rate} required mono inputMode="decimal" hint="For example 0.725" />
          <TextField label="Starts on" name="effectiveFrom" type="date" defaultValue={v?.effectiveFrom} required />
        </div>
      )}
    </FormDialog>
  );
}

export function RemoveRateDialog({ rate }: { rate: MileageRate }) {
  return (
    <FormDialog
      trigger={<Button size="sm" variant="ghost" aria-label={`Remove the rate starting ${formatDay(rate.effectiveFrom)}`}>Remove</Button>}
      title="Remove this rate?"
      description={`${perMileDollars(rate.rateMills)} a mile from ${formatDay(rate.effectiveFrom)} will not start. The rate before it stays in effect.`}
      action={removeMileageRate.bind(null, rate.id)}
      submitLabel="Remove rate"
      submitColor="error"
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}

/** EXP-01, EXP-02: where the first trip starts, and the edit that flags a visit. */
export function EditRulesDialog({ rules }: { rules: AgencyRules }) {
  return (
    <FormDialog trigger={<Button>Edit</Button>} title="Edit mileage rules" action={updateMileageRules} submitLabel="Save rules">
      {(v) => (
        <>
          <ChoiceField label="The first trip starts at" name="mileageStart" options={words.mileageStart} defaultValue={v?.mileageStart ?? rules.mileageStart} />
          <TextField
            label="Flag a visit when miles are edited by more than (%)"
            name="mileageFlagPercent"
            defaultValue={v?.mileageFlagPercent ?? String(rules.mileageFlagPercent)}
            required
            mono
            inputMode="numeric"
            hint="A supervisor checks a flagged visit before it is approved"
          />
        </>
      )}
    </FormDialog>
  );
}
