"use client";

import { Button } from "@wizeworks/silicaui-react";
import { RULE_RANGES, type AgencyRules, type NumberRule } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { updateChecks, updateFirstVisits, updateNoteDeadline } from "./actions";

const range = (key: NumberRule) => `From ${RULE_RANGES[key][0].toLocaleString()} to ${RULE_RANGES[key][1].toLocaleString()}`;

function NumberField({ rules, name, label, values, hint }: { rules: AgencyRules; name: NumberRule; label: string; values: Record<string, string> | null; hint?: string }) {
  return (
    <TextField
      label={label}
      name={name}
      defaultValue={values?.[name] ?? String(rules[name])}
      required
      mono
      inputMode="numeric"
      hint={hint ? `${hint}. ${range(name)}` : range(name)}
    />
  );
}

/** VISIT-02: the limits each check uses. */
export function EditChecksDialog({ rules }: { rules: AgencyRules }) {
  return (
    <FormDialog
      trigger={<Button>Edit</Button>}
      title="Edit checks"
      description="A visit outside a limit is flagged for a supervisor. Tighter limits mean more reviews."
      action={updateChecks}
      submitLabel="Save checks"
    >
      {(v) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField rules={rules} values={v} name="checkInRadiusMeters" label="Check-in radius (m)" />
          <NumberField rules={rules} values={v} name="gpsAccuracyMeters" label="Worst GPS accuracy (m)" />
          <NumberField rules={rules} values={v} name="scheduleWindowMinutes" label="Schedule window (± min)" />
          <NumberField rules={rules} values={v} name="clockSkewMinutes" label="Clock difference (min)" />
        </div>
      )}
    </FormDialog>
  );
}

/** APPR-01: how many of a client's first visits a supervisor checks. */
export function EditFirstVisitsDialog({ rules }: { rules: AgencyRules }) {
  return (
    <FormDialog trigger={<Button>Edit</Button>} title="Review a client's first visits" action={updateFirstVisits} submitLabel="Save" size="sm">
      {(v) => <NumberField rules={rules} values={v} name="reviewFirstVisits" label="Visits to review" hint="0 turns this off" />}
    </FormDialog>
  );
}

/** DASH-03: how many hours after check-out a note is overdue (D-39). */
export function EditNoteDeadlineDialog({ rules }: { rules: AgencyRules }) {
  return (
    <FormDialog
      trigger={<Button>Edit</Button>}
      title="When a note is overdue"
      description="A note not signed this long after check-out shows as overdue on the supervisor's Today page."
      action={updateNoteDeadline}
      submitLabel="Save"
      size="sm"
    >
      {(v) => <NumberField rules={rules} values={v} name="noteOverdueHours" label="Hours after check-out" hint="24 is one day, 168 is a week" />}
    </FormDialog>
  );
}
