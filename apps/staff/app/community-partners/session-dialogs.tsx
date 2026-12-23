"use client";

import { useState } from "react";
import { Button, Fieldset, FieldsetLegend, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, SESSION_OUTCOMES, type AvailabilityWindow, type FacilitySession, type SessionOutcome, type VisitOptions } from "@tendline/contracts";
import { FacilityOpen } from "@tendline/ui/facility-open";
import { Plus } from "@tendline/ui/icons";
import { useWords } from "@/components/lang";

type Words = ReturnType<typeof useWords>;
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { StaffChoice, WhenFields } from "@/app/visits/dialogs";
import { useOpenLink } from "@/lib/use-open-link";
import { cancelSession, fixSession, moveSession, scheduleSession } from "./actions";
import { fixForm } from "./partners";

/** D-131: the line under a session dialog's title naming the session: who, what, the day and the time. */
function sessionLine({ office }: Words["t"], terms: Words["terms"], f: Words["f"], s: FacilitySession) {
  return office.partners.fixing.about(s.staff.name, terms.service[s.service], f.shortDay(s.scheduledStart.day), f.clockRange(s.scheduledStart.time, s.scheduledEnd.time));
}

/** D-127: the hours the facility is open, and the agency's clock when it is not the reader's. */
export interface OpenHours {
  hours: AvailabilityWindow[];
  zone: string | null;
}

function SessionFields({ v, s, staff, today, open }: { v: Record<string, string> | null; s?: FacilitySession; staff: VisitOptions["staff"]; today: string; open: OpenHours }) {
  const { lang, t, terms, f } = useWords();
  const w = t.settings.facilities;
  const services = Object.fromEntries(PRIVATE_PAY_SERVICES.map((x) => [x, terms.service[x]]));
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StaffChoice staff={staff} defaultValue={v?.staffId ?? s?.staff.id ?? ""} />
        <ChoiceField label={t.settings.service} name="service" options={services} defaultValue={v?.service ?? s?.service ?? "training"} />
      </div>
      <TextField label={w.topic} name="topic" defaultValue={v?.topic ?? s?.topic ?? ""} maxLength={200} hint={w.topicHint} />
      <div className="field-description">
        <FacilityOpen lang={lang} windows={open.hours} zone={open.zone} range={(from, to) => f.clockRange(from, to)} />
      </div>
      <WhenFields day={v?.day ?? s?.scheduledStart.day ?? today} start={v?.start ?? s?.scheduledStart.time ?? "09:00"} end={v?.end ?? s?.scheduledEnd.time ?? "11:00"} />
    </>
  );
}

/** VISIT-10: book training or consulting for the facility's staff. No client. */
export function ScheduleSessionDialog({ facility, staff, today, open }: { facility: { id: string; name: string }; staff: VisitOptions["staff"]; today: string; open: OpenHours }) {
  const { t } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          {w.schedule}
        </Button>
      }
      title={w.scheduleTitle(facility.name)}
      description={w.scheduleText}
      action={scheduleSession.bind(null, facility.id)}
      submitLabel={w.scheduleButton}
      size="lg"
    >
      {(v) => <SessionFields v={v} staff={staff} today={today} open={open} />}
    </FormDialog>
  );
}

export function MoveSessionDialog({ session, staff, today, open }: { session: FacilitySession; staff: VisitOptions["staff"]; today: string; open: OpenHours }) {
  const { t, terms, f } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{w.change}</Button>}
      title={w.changeTitle}
      description={sessionLine(t, terms, f, session)}
      action={moveSession.bind(null, session.id, session.facility.id)}
      submitLabel={t.office.records.partner.saveSession}
      size="lg"
    >
      {(v) => <SessionFields v={v} s={session} staff={staff} today={today} open={open} />}
    </FormDialog>
  );
}

export function CancelSessionDialog({ session }: { session: FacilitySession }) {
  const { t, terms, f } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.cancel}</Button>}
      title={w.cancelTitle}
      description={`${sessionLine(t, terms, f, session)} ${w.cancelText}`}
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

function FixFields({ v, s, today }: { v: Record<string, string> | null; s: FacilitySession; today: string }) {
  const { t, terms } = useWords();
  const w = t.office.partners.fixing;
  const [outcome, setOutcome] = useState((v?.outcome as SessionOutcome | undefined) ?? "held");
  // Checked in, so it was held: only its end is missing.
  const choices = s.checkIn ? SESSION_OUTCOMES.filter((o) => o === "held") : SESSION_OUTCOMES;
  const typed = v?.outcome === outcome ? v : null;
  return (
    <>
      <Fieldset>
        <FieldsetLegend>{w.question}</FieldsetLegend>
        <RadioGroup name="outcome" value={outcome} onValueChange={(x) => setOutcome(x as SessionOutcome)} color="primary" className="mt-2">
          {choices.map((o) => (
            <RadioOption key={o} value={o} className="items-start max-sm:min-h-11">
              <span className="flex flex-col">
                <span className="font-semibold">{terms.sessionOutcome[o]}</span>
                <span className="text-sm text-secondary">{w.hint[o]}</span>
              </span>
            </RadioOption>
          ))}
        </RadioGroup>
      </Fieldset>
      {outcome !== "not_held" && (
        // The two answers ask for different days, so each starts from its own.
        <WhenFields
          key={outcome}
          day={typed?.day ?? (outcome === "held" ? s.scheduledStart.day : today)}
          start={typed?.start ?? (outcome === "held" ? s.checkIn?.time : null) ?? s.scheduledStart.time}
          end={typed?.end ?? s.scheduledEnd.time}
        />
      )}
      {outcome === "held" && <TextAreaField label={w.how} name="note" defaultValue={v?.note} maxLength={500} rows={2} hint={w.howHint} required />}
      {outcome === "not_held" && <TextAreaField label={w.why} name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} rows={2} required />}
    </>
  );
}

/**
 * VISIT-10 (D-111): what happened to a session nobody checked in to, or never
 * checked out of. "?open=fix-<id>" opens it from To do; onRow is the button on its row.
 */
export function FixSessionDialog({ session: s, today, onRow }: { session: FacilitySession; today: string; onRow?: boolean }) {
  const { t, terms, f } = useWords();
  const w = t.office.partners;
  const [linked, setLinked] = useOpenLink(fixForm(s.id));
  const [own, setOwn] = useState(false);
  return (
    <FormDialog
      open={onRow ? own : linked}
      onOpenChange={onRow ? setOwn : setLinked}
      {...(onRow ? { trigger: <Button size="sm" className="max-sm:min-h-11">{w.fix}</Button> } : {})}
      title={w.fixing.title}
      description={sessionLine(t, terms, f, s)}
      action={fixSession.bind(null, s.id, s.facility.id)}
      submitLabel={w.fixing.save}
      size="lg"
    >
      {(v) => <FixFields v={v} s={s} today={today} />}
    </FormDialog>
  );
}
