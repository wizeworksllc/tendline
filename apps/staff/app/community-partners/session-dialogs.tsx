"use client";

import { useState } from "react";
import { Button, RadioGroup, RadioOption } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, SESSION_OUTCOMES, type AvailabilityWindow, type FacilitySession, type SessionOutcome, type VisitOptions } from "@tendline/contracts";
import { FacilityOpen } from "@tendline/ui/facility-open";
import { useWords } from "@/components/lang";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { FieldPair, FormSection } from "@/components/record-parts";
import { StaffChoice, WhenFields } from "@/app/visits/dialogs";
import { cancelSession, fixSession, moveSession, scheduleSession } from "./actions";
import { sessionLine } from "./partners";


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
      <FormSection id="session-what" title={w.what}>
        <FieldPair>
          <StaffChoice staff={staff} defaultValue={v?.staffId ?? s?.staff.id ?? ""} />
          <ChoiceField label={t.settings.service} name="service" options={services} defaultValue={v?.service ?? s?.service ?? "training"} />
        </FieldPair>
        <TextField label={w.topic} name="topic" defaultValue={v?.topic ?? s?.topic ?? ""} maxLength={200} hint={w.topicHint} />
      </FormSection>
      <FormSection id="session-when" title={t.settings.when}>
        {/* D-127: the hours it is open, so a time outside them is a choice. Booking then asks first. */}
        <div className="field-description">
          <FacilityOpen lang={lang} windows={open.hours} zone={open.zone} range={(from, to) => f.clockRange(from, to)} />
        </div>
        <WhenFields day={v?.day ?? s?.scheduledStart.day ?? today} start={v?.start ?? s?.scheduledStart.time ?? "09:00"} end={v?.end ?? s?.scheduledEnd.time ?? "11:00"} />
      </FormSection>
    </>
  );
}

/** Where a session form goes back to: the partner's sessions. */
const sessionsOf = (facilityId: string) => `/community-partners/${facilityId}#partner-sessions`;

/** VISIT-10 (D-131): book training or consulting for the facility's staff. No client. Six fields, so a form page. */
export function ScheduleSessionForm({ facility, staff, today, open }: { facility: { id: string; name: string }; staff: VisitOptions["staff"]; today: string; open: OpenHours }) {
  const w = useWords().t.settings.facilities;
  const back = sessionsOf(facility.id);
  return (
    <PageForm action={scheduleSession.bind(null, facility.id)} submitLabel={w.scheduleButton} cancelHref={back} done={back}>
      {(v) => <SessionFields v={v} staff={staff} today={today} open={open} />}
    </PageForm>
  );
}

/** VISIT-10 (D-131): move a booked session to another day, time, person, service or topic. */
export function MoveSessionForm({ session, staff, today, open }: { session: FacilitySession; staff: VisitOptions["staff"]; today: string; open: OpenHours }) {
  const { t } = useWords();
  const back = sessionsOf(session.facility.id);
  return (
    <PageForm action={moveSession.bind(null, session.id, session.facility.id)} submitLabel={t.office.records.partner.saveSession} cancelHref={back} done={back}>
      {(v) => <SessionFields v={v} s={session} staff={staff} today={today} open={open} />}
    </PageForm>
  );
}

export function CancelSessionDialog({ session }: { session: FacilitySession }) {
  const { lang, t } = useWords();
  const w = t.settings.facilities;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.cancel}</Button>}
      title={w.cancelTitle}
      description={`${sessionLine(session, lang)} ${w.cancelText}`}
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
      <FormSection id="session-outcome" title={w.question}>
        <RadioGroup name="outcome" value={outcome} onValueChange={(x) => setOutcome(x as SessionOutcome)} color="primary">
          {choices.map((o) => (
            <RadioOption key={o} value={o} className="items-start max-sm:min-h-11">
              <span className="flex flex-col">
                <span className="font-semibold">{terms.sessionOutcome[o]}</span>
                <span className="text-sm text-secondary">{w.hint[o]}</span>
              </span>
            </RadioOption>
          ))}
        </RadioGroup>
      </FormSection>
      <FormSection id="session-details" title={w.details}>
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
      </FormSection>
    </>
  );
}

/**
 * VISIT-10 (D-111, D-131): what happened to a session nobody checked in to, or never checked out of. A form
 * page: To do's "Fix session" and the button on its row open it.
 */
export function FixSessionForm({ session: s, today }: { session: FacilitySession; today: string }) {
  const w = useWords().t.office.partners;
  const back = sessionsOf(s.facility.id);
  return (
    <PageForm action={fixSession.bind(null, s.id, s.facility.id)} submitLabel={w.fixing.save} cancelHref={back} done={back}>
      {(v) => <FixFields v={v} s={s} today={today} />}
    </PageForm>
  );
}
