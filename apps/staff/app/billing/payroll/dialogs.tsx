"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { ConsequenceLine } from "@tendline/ui/consequence-dialog";
import { Lock, Plus, Send } from "@tendline/ui/icons";
import { useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { MoreMenu } from "@/components/more-menu";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { createPeriod, deletePeriod, exportPeriod, pushPeriod } from "./actions";

/** PAY-01: the dates a new period covers, filled in from the last one. */
export function NewPeriodDialog({ startsOn, endsOn, primary }: { startsOn: string; endsOn: string; primary: boolean }) {
  const w = useWords().t.office.payroll.new;
  return (
    <FormDialog
      trigger={
        <Button color={primary ? "primary" : undefined}>
          <Plus aria-hidden />
          {w.button}
        </Button>
      }
      title={w.button}
      description={w.text}
      action={createPeriod}
      submitLabel={w.save}
      size="sm"
    >
      {(v) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label={w.first} name="startsOn" type="date" defaultValue={v?.startsOn ?? startsOn} required />
          <TextField label={w.last} name="endsOn" type="date" defaultValue={v?.endsOn ?? endsOn} required />
        </div>
      )}
    </FormDialog>
  );
}

/** PAY-01, PAY-02: export and lock a period that has ended. */
export function ExportButton({ id, label, people, visits, hours, waiting }: { id: string; label: string; people: string; visits: string; hours: string; waiting: number }) {
  const w = useWords().t.office.payroll.export;
  const lines: ConsequenceLine[] = [
    { tone: "main", result: w.made, detail: w.madeText(people, visits, hours) },
    { tone: "main", result: w.locks, detail: w.locksText },
    waiting > 0
      ? { tone: "resolve", result: w.waiting(waiting), detail: w.waitingText }
      : { tone: "none", result: w.nothingLeft, detail: w.nothingLeftText },
  ];
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button color="primary" onClick={open}>
          <Lock aria-hidden />
          {w.button}
        </Button>
      )}
      title={w.title(label)}
      lines={lines}
      confirmLabel={w.button}
      pendingLabel={w.pending}
      cancelLabel={w.notYet}
      run={() => exportPeriod(id)}
    />
  );
}

/** PAY-03 (payroll_direct add-on): send an exported period to the provider, once. */
export function PushButton({ id, label, provider, people, hours }: { id: string; label: string; provider: string; people: string; hours: string }) {
  const w = useWords().t.office.payroll.push;
  const lines: ConsequenceLine[] = [
    { tone: "main", result: w.sends, detail: w.sendsText(people, hours) },
    { tone: "main", result: w.once, detail: w.onceText },
  ];
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button color="primary" onClick={open}>
          <Send aria-hidden />
          {w.button(provider)}
        </Button>
      )}
      title={w.title(label, provider)}
      lines={lines}
      confirmLabel={w.button(provider)}
      pendingLabel={w.pending}
      cancelLabel={w.notYet}
      run={() => pushPeriod(id)}
    />
  );
}

/** Remove an open period made by mistake, from the header's More menu. Its visits stay as they are. */
export function PeriodMore({ id, label }: { id: string; label: string }) {
  const { t } = useWords();
  const w = t.office.payroll.delete;
  const [open, setOpen] = useState(false);
  return (
    <>
      <MoreMenu label={t.shared.billing.moreActions} items={[{ label: w.button, onSelect: () => setOpen(true) }]} />
      <ConfirmButton
        open={open}
        onOpenChange={setOpen}
        title={w.title(label)}
        lines={[
          { tone: "main", result: w.removed, detail: w.removedText },
          { tone: "none", result: w.noChange, detail: w.noChangeText },
        ]}
        confirmLabel={w.confirm}
        pendingLabel={w.pending}
        cancelLabel={w.keep}
        run={() => deletePeriod(id)}
      />
    </>
  );
}
