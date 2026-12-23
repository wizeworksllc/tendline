"use client";

import { Button } from "@wizeworks/silicaui-react";
import { REPORT_EVERY_MONTHS_MAX, type ClientReportDeadlines, type ReportDeadline } from "@tendline/contracts";
import { ConfirmButton } from "@/components/confirm-button";
import { ChoiceField, DateTextField, FormDialog } from "@/components/form-dialog";
import { initialFormState } from "@/lib/form-state";
import { useWords } from "@/components/lang";
import { addReportDeadline, changeReportDeadline, stopReportDeadline } from "./actions";

/** "Once", then every 1 to 12 months, as select options; "" is once. */
function useRepeats(): Record<string, string> {
  const { t } = useWords();
  const w = t.clinical.schedules;
  const out: Record<string, string> = { "": w.once };
  for (let m = 1; m <= REPORT_EVERY_MONTHS_MAX; m++) out[String(m)] = w.every(m);
  return out;
}

const writerOptions = (writers: ClientReportDeadlines["writers"]) => Object.fromEntries(writers.map((p) => [p.id, p.name]));

/** RPT-01: schedule a report the client needs. */
export function AddScheduleDialog({ clientId, data, today }: { clientId: string; data: ClientReportDeadlines; today: string }) {
  const { t } = useWords();
  const w = t.clinical.schedules;
  const repeats = useRepeats();
  return (
    <FormDialog trigger={<Button>{w.add}</Button>} title={w.addTitle} description={w.addText} action={addReportDeadline.bind(null, clientId)} submitLabel={w.add}>
      {(v) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ChoiceField label={w.kind} name="templateId" options={Object.fromEntries(data.kinds.map((k) => [k.id, k.name]))} defaultValue={v?.templateId ?? data.kinds[0]?.id ?? ""} />
          <ChoiceField label={w.writer} name="writerId" options={writerOptions(data.writers)} defaultValue={v?.writerId ?? data.writers[0]?.id ?? ""} hint={w.writerHint} />
          <DateTextField label={w.firstDue} name="firstDue" mode="pick" min={today} defaultValue={v?.firstDue} required />
          <ChoiceField label={w.repeats} name="everyMonths" options={repeats} defaultValue={v?.everyMonths ?? "6"} hint={w.repeatHint} />
        </div>
      )}
    </FormDialog>
  );
}

/** RPT-01: change who writes it or how often. */
export function ChangeScheduleDialog({ clientId, schedule, writers }: { clientId: string; schedule: ReportDeadline; writers: ClientReportDeadlines["writers"] }) {
  const { t } = useWords();
  const w = t.clinical.schedules;
  const repeats = useRepeats();
  // A writer who has since left still shows, so the select keeps the saved value.
  const people = writers.some((p) => p.id === schedule.writer.id) ? writers : [schedule.writer, ...writers];
  return (
    <FormDialog
      trigger={<Button size="sm" aria-label={w.changeTitle(schedule.kind.name)}>{w.change}</Button>}
      title={w.changeTitle(schedule.kind.name)}
      description={w.changeText}
      action={changeReportDeadline.bind(null, clientId, schedule.id)}
      submitLabel={w.saveSchedule}
      size="sm"
    >
      {(v) => (
        <>
          <ChoiceField label={w.writer} name="writerId" options={writerOptions(people)} defaultValue={v?.writerId ?? schedule.writer.id} hint={w.writerHint} />
          <ChoiceField label={w.repeats} name="everyMonths" options={repeats} defaultValue={v?.everyMonths ?? (schedule.everyMonths ? String(schedule.everyMonths) : "")} hint={w.repeatHint} />
        </>
      )}
    </FormDialog>
  );
}

/** RPT-01: stop a schedule; reports met or late stay on the record. */
export function StopScheduleButton({ clientId, schedule }: { clientId: string; schedule: ReportDeadline }) {
  const { t } = useWords();
  const w = t.clinical.schedules;
  return (
    <ConfirmButton
      trigger={(open) => <Button size="sm" className="max-sm:min-h-11" onClick={open} aria-label={w.stopTitle(schedule.kind.name)}>{w.stop}</Button>}
      title={w.stopTitle(schedule.kind.name)}
      lines={[
        { tone: "main", result: w.stopResult, detail: w.stopResultText },
        { tone: "none", result: w.stopKept, detail: w.stopKeptText },
      ]}
      confirmLabel={w.stopButton}
      pendingLabel={w.stopping}
      cancelLabel={w.stopKeep}
      run={async () => (await stopReportDeadline(clientId, schedule.id, initialFormState, new FormData())).error}
    />
  );
}
