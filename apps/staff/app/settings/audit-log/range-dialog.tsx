"use client";

import { Button } from "@wizeworks/silicaui-react";
import { AUDIT_CUSTOM_MAX_DAYS } from "@tendline/contracts";
import { FormDialog, DateTextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { pickRange } from "./actions";

/** PLAT-03: a custom period for the audit log, from one day to another. */
export function PickDatesDialog({ keep, from, to }: { keep: string; from: string; to: string }) {
  const w = useWords().t.settings.audit.range;
  return (
    <FormDialog
      trigger={<Button>{w.pick}</Button>}
      title={w.title}
      description={w.text(AUDIT_CUSTOM_MAX_DAYS)}
      action={pickRange.bind(null, keep)}
      submitLabel={w.show}
      size="sm"
    >
      {(v) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateTextField mode="pick" label={w.first} name="from" defaultValue={v?.from ?? from} required />
          <DateTextField mode="pick" label={w.last} name="to" defaultValue={v?.to ?? to} required />
        </div>
      )}
    </FormDialog>
  );
}
