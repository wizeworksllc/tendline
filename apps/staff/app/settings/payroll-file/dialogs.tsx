"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { PayrollFilePage } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { updatePayrollFile } from "./actions";

const CODE_HINT = "Use the code your payroll system has for it. Letters, digits, dashes and underscores";

/** PAY-01 (Q-09): the layout and the two earning codes. */
export function EditPayrollFileDialog({ page }: { page: PayrollFilePage }) {
  return (
    <FormDialog
      trigger={<Button>Edit</Button>}
      title="Edit the payroll file"
      description="Pick the layout your payroll system imports. Periods already exported download in the new layout too."
      action={updatePayrollFile}
      submitLabel="Save"
    >
      {(v) => (
        <>
          <ChoiceField label="Layout" name="payrollLayout" options={words.payrollLayout} defaultValue={v?.payrollLayout ?? page.layout} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Mileage earning code" name="payrollMileageCode" defaultValue={v?.payrollMileageCode ?? page.mileageCode} required mono maxLength={20} hint={CODE_HINT} />
            <TextField label="Expenses earning code" name="payrollExpenseCode" defaultValue={v?.payrollExpenseCode ?? page.expenseCode} required mono maxLength={20} hint={CODE_HINT} />
          </div>
        </>
      )}
    </FormDialog>
  );
}
