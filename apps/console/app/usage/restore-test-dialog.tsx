"use client";

import { Button } from "@wizeworks/silicaui-react";
import { consoleWords } from "@tendline/i18n";
import { ChoiceField, FormDialog, TextAreaField, DateTextField } from "@/components/form-dialog";
import { logRestoreTest } from "../actions";

/** TEN-11: log the quarterly backup restore test. `today` is the operator's own day. */
export function RestoreTestDialog({ today }: { today: string }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Log a restore test</Button>}
      title="Log a restore test"
      description="Restore last night's backup to a scratch server, check it, then log it here. Run one each quarter."
      action={logRestoreTest}
      submitLabel="Log test"
    >
      {(v) => (
        <>
          <DateTextField mode="type" label="Day it ran" name="testedOn" defaultValue={v?.testedOn ?? today} required />
          <ChoiceField label="Result" name="result" options={consoleWords.restoreResult} defaultValue={v?.result ?? "passed"} />
          <TextAreaField
            label="What was restored and checked"
            name="note"
            defaultValue={v?.note}
            maxLength={1000}
            required
            hint="Which backup, where it was restored, and what you compared. Infrastructure only: no agency or client data."
          />
        </>
      )}
    </FormDialog>
  );
}
