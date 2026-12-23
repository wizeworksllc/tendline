"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { SupervisionSettings } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateSupervisionTarget } from "./actions";

/** SUP-02: the share of delivered hours and the fewest meetings a month. */
export function EditSupervisionTargetDialog({ target }: { target: SupervisionSettings }) {
  const { t } = useWords();
  const w = t.clinical.supervisionTarget;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editTitle}>{t.common.edit}</Button>} title={w.editTitle} description={w.editText} action={updateSupervisionTarget} submitLabel={t.common.save} size="sm">
      {(v) => (
        <div className="flex flex-col gap-4">
          <TextField label={w.shareField} name="percent" inputMode="decimal" defaultValue={v?.percent ?? String(target.percent)} hint={w.shareHint} required />
          <TextField label={w.meetingsField} name="meetings" inputMode="numeric" defaultValue={v?.meetings ?? String(target.meetings)} hint={w.meetingsHint} required />
        </div>
      )}
    </FormDialog>
  );
}
