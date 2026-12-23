"use client";

import { Button } from "@wizeworks/silicaui-react";
import { RULE_RANGES, type AgencyRules, type NumberRule } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateChecks, updateReviews } from "./actions";

function NumberField({ rules, name, label, values, hint }: { rules: AgencyRules; name: NumberRule; label: string; values: Record<string, string> | null; hint?: string }) {
  const { t, f } = useWords();
  const s = t.settings;
  const range = s.range(f.number(RULE_RANGES[name][0]), f.number(RULE_RANGES[name][1]));
  return (
    <TextField
      label={label}
      name={name}
      defaultValue={values?.[name] ?? String(rules[name])}
      required
      mono
      inputMode="numeric"
      hint={hint ? s.verification.hintRange(hint, range) : range}
    />
  );
}

/** VISIT-02: the limits each check uses. */
export function EditChecksDialog({ rules }: { rules: AgencyRules }) {
  const { t } = useWords();
  const w = t.settings.verification;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>}
      title={w.editChecks}
      description={w.editChecksText}
      action={updateChecks}
      submitLabel={w.saveChecks}
    >
      {(v) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NumberField rules={rules} values={v} name="checkInRadiusMeters" label={w.radius} />
          <NumberField rules={rules} values={v} name="gpsAccuracyMeters" label={w.accuracy} />
          <NumberField rules={rules} values={v} name="scheduleWindowMinutes" label={w.window} />
          <NumberField rules={rules} values={v} name="clockSkewMinutes" label={w.skew} />
        </div>
      )}
    </FormDialog>
  );
}

/** APPR-01, DASH-03: how many of an individual's first visits a supervisor checks, and when a service log not submitted is overdue (D-42, D-128). */
export function EditReviewsDialog({ rules }: { rules: AgencyRules }) {
  const { t } = useWords();
  const w = t.settings.verification;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editReviews}>{t.common.edit}</Button>}
      title={w.editReviews}
      description={w.overdueDialogText}
      action={updateReviews}
      submitLabel={t.common.save}
      size="sm"
    >
      {(v) => (
        <>
          <NumberField rules={rules} values={v} name="reviewFirstVisits" label={w.visitsToReview} hint={w.zeroOff} />
          <NumberField rules={rules} values={v} name="submitOverdueHours" label={w.hoursAfter} hint={w.hoursHint} />
        </>
      )}
    </FormDialog>
  );
}
