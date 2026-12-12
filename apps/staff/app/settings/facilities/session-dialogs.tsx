"use client";

import { Button } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, type FacilitySession, type VisitOptions } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { StaffChoice, WhenFields } from "../../visits/dialogs";
import { cancelSession, moveSession, scheduleSession } from "./actions";

function SessionFields({ v, s, staff, today }: { v: Record<string, string> | null; s?: FacilitySession; staff: VisitOptions["staff"]; today: string }) {
  const { t, terms } = useWords();
  const w = t.settings.facilities;
  const services = Object.fromEntries(PRIVATE_PAY_SERVICES.map((x) => [x, terms.service[x]]));
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StaffChoice staff={staff} defaultValue={v?.staffId ?? s?.staff.id ?? ""} />
        <ChoiceField label={t.settings.service} name="service" options={services} defaultValue={v?.service ?? s?.service ?? "training"} />
      </div>
      <TextField label={w.topic} name="topic" defaultValue={v?.topic ?? s?.topic ?? ""} maxLength={200} hint={w.topicHint} />
      <WhenFields day={v?.day ?? s?.scheduledStart.day ?? today} start={v?.start ?? s?.scheduledStart.time ?? "09:00"} end={v?.end ?? s?.scheduledEnd.time ?? "11:00"} />
    </>
  );
}

/** VISIT-10: book training or consulting for the facility's staff. No client. */
export function ScheduleSessionDialog({ facility, staff, today }: { facility: { id: string; name: string }; staff: VisitOptions["staff"]; today: string }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={<Button>{w.schedule}</Button>}
      title={w.scheduleTitle(facility.name)}
      description={w.scheduleText}
      action={scheduleSession.bind(null, facility.id)}
      submitLabel={w.scheduleButton}
      size="lg"
    >
      {(v) => <SessionFields v={v} staff={staff} today={today} />}
    </FormDialog>
  );
}

export function MoveSessionDialog({ session, staff, today }: { session: FacilitySession; staff: VisitOptions["staff"]; today: string }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.change}</Button>}
      title={w.changeTitle}
      action={moveSession.bind(null, session.id, session.facility.id)}
      submitLabel={t.common.save}
      size="lg"
    >
      {(v) => <SessionFields v={v} s={session} staff={staff} today={today} />}
    </FormDialog>
  );
}

export function CancelSessionDialog({ session }: { session: FacilitySession }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" variant="ghost" color="error">{t.common.cancel}</Button>}
      title={w.cancelTitle}
      description={w.cancelText}
      action={cancelSession.bind(null, session.id, session.facility.id)}
      submitLabel={w.cancelSession}
      submitColor="error"
      closeLabel={w.keepSession}
      size="sm"
    >
      {(v) => <TextAreaField label={w.reason} name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} />}
    </FormDialog>
  );
}
