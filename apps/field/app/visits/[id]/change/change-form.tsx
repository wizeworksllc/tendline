"use client";

import { useActionState, useRef, useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { ClientAvailabilityWindow, VisitChangeScope, VisitDetail, VisitOptions } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { FormModalBody, FormModalFoot, useFormModal, useTypedForm } from "@tendline/ui/form-modal";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { useWords } from "@/components/lang";
import { FormSection } from "@/components/record-parts";
import { AskFirst, IndividualTimes, PlaceFields, Refused, ScopeField, WhenFields } from "@/components/visit-booking";
import { changeVisit } from "@/app/schedule/actions";
import { CancelForm } from "./cancel-form";

/** SCHED-06: another day, time or place for this visit; for it and its later repeats, the time or the place. Cancelling the visit is one step further, in the same modal. */
export function ChangeForm({
  visit,
  facilities,
  times,
  timesZone,
  today,
  lede,
  when,
}: {
  visit: VisitDetail;
  facilities: VisitOptions["facilities"];
  /** SCHED-04: the individual's times that suit and times to avoid. */
  times: readonly ClientAvailabilityWindow[];
  timesZone: string | null;
  today: string;
  /** The authorization it bills against, and its dates. */
  lede: string;
  /** The visit's day and time, for the question before it is cancelled. */
  when: string;
}) {
  const { t } = useWords();
  const w = t.change;
  const [state, send, pending] = useActionState(guardAction(changeVisit.bind(null, visit.id)), null);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  const typed = useTypedForm(form);
  const [cancelling, setCancelling] = useState(false);
  const { leave } = useFormModal(typed);
  const [scope, setScope] = useState<VisitChangeScope>("one");
  const later = scope === "later";
  if (cancelling) return <CancelForm visitId={visit.id} later={visit.series?.later ?? 0} when={when} back={() => setCancelling(false)} />;
  return (
    <form ref={form} action={send} className="flex min-h-0 flex-auto flex-col">
      <FormModalBody>
        <FormSection id="when" title={w.when} lede={lede}>
          <ScopeField later={visit.series?.later ?? 0} scope={scope} onChange={setScope} />
          {later && <p className="text-sm text-secondary">{w.laterDay}</p>}
          <IndividualTimes windows={times} zone={timesZone} />
          <WhenFields day={visit.scheduledStart.day} start={visit.scheduledStart.time} end={visit.scheduledEnd.time} dayLabel={t.book.date} min={today} noDay={later} />
          <PlaceFields facilities={facilities} location={visit.location} facilityId={visit.facility?.id ?? ""} noHome={false} zone={timesZone} />
        </FormSection>
        {state?.error && <Refused error={state.error} />}
        {state?.warning && <AskFirst key={state.sent} warning={state.warning} title={w.checkFirst} label={w.acknowledge} />}
      </FormModalBody>
      <FormModalFoot start={<Button type="button" color="error" variant="ghost" onClick={() => setCancelling(true)}>{w.cancelHeading}</Button>}>
        <Button type="button" onClick={leave}>{t.cancel}</Button>
        <Button type="submit" color="primary" disabled={pending}>
          {pending ? w.saving : w.save}
        </Button>
      </FormModalFoot>
    </form>
  );
}
