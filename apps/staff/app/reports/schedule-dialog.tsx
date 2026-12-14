"use client";

import { Button, Fieldset, FieldsetLegend, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { REPORT_EMAIL_EVERY, type ReportEmailEvery, type ReportName } from "@tendline/contracts";
import { Mail } from "@tendline/ui/icons";
import { FormDialog } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { saveSchedule } from "./schedule-actions";

/** DASH-05: how often this person gets an email that the report is ready, or none. */
export function ScheduleDialog({ report, every }: { report: ReportName; every: ReportEmailEvery | null }) {
  const { t, terms } = useWords();
  const w = t.office.reports.schedule;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {/* The schedule sits beside the button; the button keeps its one short label. */}
      {every && <span className="text-sm text-secondary">{w.on(terms.reportEmailEvery[every])}</span>}
      <FormDialog
      trigger={
        <Button>
          <Mail aria-hidden />
          {w.button}
        </Button>
      }
      title={w.title}
      description={w.text}
      action={saveSchedule.bind(null, report)}
      submitLabel={w.save}
      size="sm"
    >
      {(v) => (
        <Fieldset>
          <FieldsetLegend>{w.legend}</FieldsetLegend>
          <RadioGroup name="every" defaultValue={v?.every ?? every ?? ""} color="primary" className="flex flex-col gap-2">
            <RadioOption value="">{w.off}</RadioOption>
            {REPORT_EMAIL_EVERY.map((e) => (
              <RadioOption key={e} value={e}>{terms.reportEmailEvery[e]}</RadioOption>
            ))}
          </RadioGroup>
        </Fieldset>
        )}
      </FormDialog>
    </span>
  );
}
