"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { Lock, Plus, Trash2 } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { FormDialog, TextField } from "@/components/form-dialog";
import { createPeriod, deletePeriod, exportPeriod } from "./actions";

/** PAY-01: the dates a new period covers, filled in from the last one. */
export function NewPeriodDialog({ startsOn, endsOn, primary }: { startsOn: string; endsOn: string; primary: boolean }) {
  return (
    <FormDialog
      trigger={
        <Button color={primary ? "primary" : undefined}>
          <Plus aria-hidden />
          New pay period
        </Button>
      }
      title="New pay period"
      description="It holds every approved visit up to its last day that is not in an earlier period. Periods can't overlap."
      action={createPeriod}
      submitLabel="Open pay period"
      size="sm"
    >
      {(v) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="First day" name="startsOn" type="date" defaultValue={v?.startsOn ?? startsOn} required />
          <TextField label="Last day" name="endsOn" type="date" defaultValue={v?.endsOn ?? endsOn} required />
        </div>
      )}
    </FormDialog>
  );
}

/** PAY-01, PAY-02: export and lock a period that has ended. */
export function ExportButton({ id, label, people, visits, hours, waiting }: { id: string; label: string; people: string; visits: string; hours: string; waiting: number }) {
  const lines: ConsequenceLine[] = [
    { tone: "main", result: "The file is made", detail: `${people}, ${visits}, ${hours}. Download it and import it in your payroll system.` },
    { tone: "main", result: "The period locks", detail: "Its lines and visits can't change. Mileage on its visits can't be edited." },
    waiting > 0
      ? { tone: "resolve", result: `${waiting === 1 ? "1 visit is" : `${waiting} visits are`} not approved yet`, detail: "Once approved, they go in the next period as late lines." }
      : { tone: "none", result: "Nothing is left out", detail: "Every visit that happened in this period is approved." },
  ];
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button color="primary" onClick={open}>
          <Lock aria-hidden />
          Export and lock
        </Button>
      )}
      title={`Export and lock ${label}?`}
      lines={lines}
      confirmLabel="Export and lock"
      pendingLabel="Exporting…"
      cancelLabel="Not yet"
      run={() => exportPeriod(id)}
    />
  );
}

/** Remove an open period made by mistake. Its visits stay as they are. */
export function DeleteButton({ id, label }: { id: string; label: string }) {
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button variant="ghost" onClick={open}>
          <Trash2 aria-hidden />
          Delete
        </Button>
      )}
      title={`Delete the pay period ${label}?`}
      lines={[
        { tone: "main", result: "The period is removed", detail: "Nothing was exported from it." },
        { tone: "none", result: "No visit changes", detail: "Its approved visits go in the next period you open." },
      ]}
      confirmLabel="Delete period"
      pendingLabel="Deleting…"
      cancelLabel="Keep it"
      run={() => deletePeriod(id)}
    />
  );
}
