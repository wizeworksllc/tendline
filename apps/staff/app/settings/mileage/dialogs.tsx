"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { AgencyRules, MileageRate } from "@tendline/contracts";
import { ChoiceField, FormDialog, DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { perMileDollars } from "@/lib/format";
import { addMileageRate, removeMileageRate, updateMileageRules } from "./actions";

/** EXP-04: a new rate per mile. The agency's first rate can start any day; later ones start after today. */
export function AddRateDialog({ first }: { first: boolean }) {
  const { t } = useWords();
  const w = t.settings.mileage;
  return (
    <FormDialog
      trigger={<Button size={first ? undefined : "sm"} className="max-sm:min-h-11">{first ? w.setRate : w.addRate}</Button>}
      title={first ? w.setTitle : w.addTitle}
      description={first ? w.setText : w.addText}
      action={addMileageRate}
      submitLabel={first ? w.setRate : w.addRate}
    >
      {(v) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label={w.rateLabel} name="rate" defaultValue={v?.rate} required mono inputMode="decimal" hint={w.rateHint} />
          <DateTextField mode="pick" label={t.settings.startsOn} name="effectiveFrom" defaultValue={v?.effectiveFrom} required />
        </div>
      )}
    </FormDialog>
  );
}

export function RemoveRateDialog({ rate }: { rate: MileageRate }) {
  const { t, f } = useWords();
  const w = t.settings.mileage;
  const day = f.date(rate.effectiveFrom);
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.removeLabel(day)}>{t.common.remove}</Button>}
      title={w.removeTitle}
      description={w.removeText(perMileDollars(rate.rateMills), day)}
      action={removeMileageRate.bind(null, rate.id)}
      submitLabel={w.removeRate}
      submitColor="error"
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}

/** EXP-01, EXP-02: where the first trip starts, and the edit that flags a visit. */
export function EditRulesDialog({ rules }: { rules: AgencyRules }) {
  const { t, terms } = useWords();
  const w = t.settings.mileage;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>} title={w.editRules} action={updateMileageRules} submitLabel={w.saveRules}>
      {(v) => (
        <>
          <ChoiceField label={w.firstTrip} name="mileageStart" options={terms.mileageStart} defaultValue={v?.mileageStart ?? rules.mileageStart} />
          <TextField
            label={w.flagLabel}
            name="mileageFlagPercent"
            defaultValue={v?.mileageFlagPercent ?? String(rules.mileageFlagPercent)}
            required
            mono
            inputMode="numeric"
            hint={w.flagHint}
          />
        </>
      )}
    </FormDialog>
  );
}
