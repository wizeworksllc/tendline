"use client";

import { useId, useState } from "react";
import { Button, Fieldset, FieldsetLegend, Label, NativeSelect, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { MISSED_REASONS, VISIT_CHANGE_SCOPES, type VisitDetail, type VisitOptions } from "@tendline/contracts";
import { MoreMenu } from "@tendline/ui/more-menu";
import { FormDialog, TextAreaField, DateTextField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { cancelVisit, markMissed } from "./actions";

/** SCHED-01: whether a cancel is for this visit only, or it and the later ones in its series. Only when later ones exist. */
function ScopeField({ visit, v }: { visit: VisitDetail; v: Record<string, string> | null }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const later = visit.series?.later ?? 0;
  if (later === 0) return null;
  return (
    <Fieldset>
      <FieldsetLegend>{t.which}</FieldsetLegend>
      <RadioGroup name="scope" defaultValue={v?.scope ?? "one"} orientation="horizontal" color="primary">
        {VISIT_CHANGE_SCOPES.map((scope) => (
          <RadioOption key={scope} value={scope}>{terms.visitChangeScope[scope]}</RadioOption>
        ))}
      </RadioGroup>
      <p className="field-description mt-2">{t.whichHint(later)}</p>
    </Fieldset>
  );
}

export function StaffChoice({ staff, defaultValue }: { staff: VisitOptions["staff"]; defaultValue: string }) {
  const t = useWords().t.visits.dialogs;
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t.consultant}</Label>
      {/* A failed save resets the form; the key makes the select take the value that was sent. */}
      <NativeSelect key={defaultValue} id={id} name="staffId" defaultValue={defaultValue} required>
        <option value="">{t.chooseWho}</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>{s.name}, {s.title}</option>
        ))}
      </NativeSelect>
    </div>
  );
}

export function WhenFields({ day, start, end, dayLabel, onDay }: { day: string; start: string; end: string; dayLabel?: string; onDay?: (day: string) => void }) {
  const t = useWords().t.visits.dialogs;
  return (
    <div className="grid grid-cols-2 gap-4 max-sm:*:first:col-span-2 sm:grid-cols-3">
      <DateTextField mode="pick" label={dayLabel ?? t.date} name="day" defaultValue={day} {...(onDay ? { onChange: onDay } : {})} required />
      <TextField label={t.start} name="start" type="time" defaultValue={start} hint={t.yourTime} required />
      <TextField label={t.end} name="end" type="time" defaultValue={end} hint={t.yourTime} required />
    </div>
  );
}

/** D-65: a scheduled visit's rare action, cancelling it, sits behind the header's More button. */
export function VisitMoreMenu({ visit }: { visit: VisitDetail }) {
  const { t } = useWords();
  const [cancelling, setCancelling] = useState(false);
  return (
    <>
      <MoreMenu label={t.common.more} items={[{ label: t.visits.dialogs.cancel, onSelect: () => setCancelling(true) }]} />
      <CancelVisitDialog visit={visit} open={cancelling} onOpenChange={setCancelling} />
    </>
  );
}

/** D-169: at the foot of a booked visit, beside Edit visit. */
export function CancelVisitButton({ visit }: { visit: VisitDetail }) {
  const t = useWords().t.visits.dialogs;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{t.cancel}</Button>
      <CancelVisitDialog visit={visit} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Cancel a visit that has not started. It stays on the record with the reason. */
export function CancelVisitDialog({ visit, open, onOpenChange }: { visit: VisitDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useWords().t.visits.dialogs;
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t.cancelTitle}
      description={t.cancelText}
      action={cancelVisit.bind(null, visit.id)}
      submitLabel={t.cancel}
      submitColor="error"
      closeLabel={t.keep}
      size="sm"
    >
      {(v) => (
        <>
          <TextAreaField label={t.reason} name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} />
          <ScopeField visit={visit} v={v} />
        </>
      )}
    </FormDialog>
  );
}

/** VISIT-01 (D-55): a visit that was due and did not happen. It stays on the record as missed, with the reason. */
export function MarkMissedDialog({ visit }: { visit: VisitDetail }) {
  const { t: words, terms } = useWords();
  const t = words.visits.dialogs;
  const reasonId = useId();
  return (
    <FormDialog
      trigger={<Button>{t.missed}</Button>}
      title={t.missedTitle}
      description={t.missedText}
      action={markMissed.bind(null, visit.id)}
      submitLabel={t.missed}
      closeLabel={t.keep}
      size="sm"
    >
      {(v) => (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={reasonId}>{t.missedReason}</Label>
            <NativeSelect id={reasonId} name="reason" defaultValue={v?.reason ?? MISSED_REASONS[0]} required>
              {MISSED_REASONS.map((r) => (
                <option key={r} value={r}>{terms.missedReason[r]}</option>
              ))}
            </NativeSelect>
          </div>
          <TextAreaField label={t.missedNote} name="note" defaultValue={v?.note} maxLength={500} hint={t.missedNoteHint} rows={3} />
        </>
      )}
    </FormDialog>
  );
}
