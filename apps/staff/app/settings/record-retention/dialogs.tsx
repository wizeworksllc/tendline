"use client";

import { Button } from "@wizeworks/silicaui-react";
import { RETENTION_RANGES, type RetentionRecord, type RetentionRules } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { formatDay } from "@/lib/format";
import { holdRecords, releaseHold, updateRetention } from "./actions";

const range = (key: keyof RetentionRules) => `From ${RETENTION_RANGES[key][0]} to ${RETENTION_RANGES[key][1]}`;

/** Q-14: the Owner's two rules. */
export function EditRetentionDialog({ rules }: { rules: RetentionRules }) {
  return (
    <FormDialog
      trigger={<Button>Edit</Button>}
      title="Edit record retention"
      description="A shorter period means records come due sooner. Check the period with your counsel before you change it."
      action={updateRetention}
      submitLabel="Save rules"
    >
      {(v) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Years after discharge" name="years" defaultValue={v?.years ?? String(rules.years)} required mono inputMode="numeric" hint={`Title 17 asks for 5 or more. ${range("years")}`} />
          <TextField label="Minor's records kept until age" name="minorAge" defaultValue={v?.minorAge ?? String(rules.minorAge)} required mono inputMode="numeric" hint={range("minorAge")} />
        </div>
      )}
    </FormDialog>
  );
}

/** Q-14: keep one client's records past their date. */
export function HoldDialog({ record }: { record: RetentionRecord }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Hold</Button>}
      title={`Hold ${record.name}'s records`}
      description={`The records stay past ${formatDay(record.keepUntil)} until you release the hold.`}
      action={holdRecords.bind(null, record.clientId)}
      submitLabel="Hold records"
      size="sm"
    >
      {(v) => (
        <TextAreaField
          label="Why keep them"
          name="reason"
          defaultValue={v?.reason}
          maxLength={300}
          rows={3}
          required
          hint="For example: a lawsuit, an audit or a records request. Write no health information here."
        />
      )}
    </FormDialog>
  );
}

/** Q-14: the records follow the agency's rules again. */
export function ReleaseHoldDialog({ record }: { record: RetentionRecord }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Release</Button>}
      title={`Release the hold on ${record.name}'s records`}
      description={`The records follow the agency's rules again. Their date is ${formatDay(record.keepUntil)}.`}
      action={releaseHold.bind(null, record.clientId)}
      submitLabel="Release hold"
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}
