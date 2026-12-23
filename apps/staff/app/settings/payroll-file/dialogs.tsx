"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { PayrollFilePage } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updatePayrollFile } from "./actions";

/** PAY-01 (Q-09): the layout and the two earning codes. */
export function EditPayrollFileDialog({ page }: { page: PayrollFilePage }) {
  const { t, terms } = useWords();
  const w = t.settings.payrollFile;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>}
      title={w.editTitle}
      description={w.editText}
      action={updatePayrollFile}
      submitLabel={t.common.save}
    >
      {(v) => (
        <>
          <ChoiceField label={w.layout} name="payrollLayout" options={terms.payrollLayout} defaultValue={v?.payrollLayout ?? page.layout} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={w.mileageCode} name="payrollMileageCode" defaultValue={v?.payrollMileageCode ?? page.mileageCode} required mono maxLength={20} hint={w.codeHint} />
            <TextField label={w.expenseCode} name="payrollExpenseCode" defaultValue={v?.payrollExpenseCode ?? page.expenseCode} required mono maxLength={20} hint={w.codeHint} />
          </div>
        </>
      )}
    </FormDialog>
  );
}
