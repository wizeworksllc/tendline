"use client";

import { Button } from "@wizeworks/silicaui-react";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateReportAlerts } from "./actions";

/** RPT-03: the agency's own days before a report is due. */
export function EditAlertDaysDialog({ extra }: { extra: number[] }) {
  const { t } = useWords();
  const w = t.clinical.alerts;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editTitle}>{t.common.edit}</Button>} title={w.editTitle} description={w.alwaysText} action={updateReportAlerts} submitLabel={t.common.save} size="sm">
      {(v) => <TextField label={w.field} name="extra" defaultValue={v?.extra ?? extra.join(", ")} mono inputMode="numeric" hint={w.hint} />}
    </FormDialog>
  );
}
