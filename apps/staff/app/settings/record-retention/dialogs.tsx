"use client";

import { Button } from "@wizeworks/silicaui-react";
import { RETENTION_RANGES, type RetentionRecord, type RetentionRules } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { holdRecords, releaseHold, updateRetention } from "./actions";

/** Q-14: the Owner's two rules. */
export function EditRetentionDialog({ rules }: { rules: RetentionRules }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.retention;
  const range = (key: keyof RetentionRules) => s.range(String(RETENTION_RANGES[key][0]), String(RETENTION_RANGES[key][1]));
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>}
      title={w.editTitle}
      description={w.editText}
      action={updateRetention}
      submitLabel={w.saveRules}
    >
      {(v) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label={w.years} name="years" defaultValue={v?.years ?? String(rules.years)} required mono inputMode="numeric" hint={w.yearsHint(range("years"))} />
          <TextField label={w.minorAge} name="minorAge" defaultValue={v?.minorAge ?? String(rules.minorAge)} required mono inputMode="numeric" hint={range("minorAge")} />
        </div>
      )}
    </FormDialog>
  );
}

/** Q-14: keep one client's records past their date. */
export function HoldDialog({ record }: { record: RetentionRecord }) {
  const { t, f } = useWords();
  const w = t.settings.retention;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.hold}</Button>}
      title={w.holdTitle(record.name)}
      description={w.holdText(f.date(record.keepUntil))}
      action={holdRecords.bind(null, record.clientId)}
      submitLabel={w.holdRecords}
      size="sm"
    >
      {(v) => (
        <TextAreaField
          label={w.why}
          name="reason"
          defaultValue={v?.reason}
          maxLength={300}
          rows={3}
          required
          hint={w.whyHint}
        />
      )}
    </FormDialog>
  );
}

/** Q-14: the records follow the agency's rules again. */
export function ReleaseHoldDialog({ record }: { record: RetentionRecord }) {
  const { t, f } = useWords();
  const w = t.settings.retention;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.release}</Button>}
      title={w.releaseTitle(record.name)}
      description={w.releaseText(f.date(record.keepUntil))}
      action={releaseHold.bind(null, record.clientId)}
      submitLabel={w.releaseHold}
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}
