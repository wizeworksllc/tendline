"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import type { ClientAvailabilityWindow, VisitChangeScope, VisitDetail, VisitOptions } from "@tendline/contracts";
import { guardAction } from "@tendline/ui/app-updated";
import { useKeepFields } from "@tendline/ui/keep-fields";
import { useWords } from "@/components/lang";
import { FormActions } from "@/components/record-parts";
import { AskFirst, IndividualTimes, PlaceFields, Refused, ScopeField, WhenFields } from "@/components/visit-booking";
import { changeVisit } from "@/app/schedule/actions";

/** SCHED-06: another day, time or place for this visit; for it and its later repeats, the time or the place. Cancel goes back to the visit. */
export function ChangeForm({
  visit,
  facilities,
  times,
  timesZone,
  today,
  back,
}: {
  visit: VisitDetail;
  facilities: VisitOptions["facilities"];
  /** SCHED-04: the individual's times that suit and times to avoid. */
  times: readonly ClientAvailabilityWindow[];
  timesZone: string | null;
  today: string;
  back: string;
}) {
  const { t } = useWords();
  const w = t.change;
  const [state, send, pending] = useActionState(guardAction(changeVisit.bind(null, visit.id)), null);
  const form = useRef<HTMLFormElement>(null);
  useKeepFields(form);
  const [scope, setScope] = useState<VisitChangeScope>("one");
  const later = scope === "later";
  return (
    <form ref={form} action={send} className="flex flex-col gap-4">
      <ScopeField later={visit.series?.later ?? 0} scope={scope} onChange={setScope} />
      {later && <p className="text-sm text-secondary">{w.laterDay}</p>}
      <IndividualTimes windows={times} zone={timesZone} />
      <WhenFields day={visit.scheduledStart.day} start={visit.scheduledStart.time} end={visit.scheduledEnd.time} dayLabel={t.book.date} min={today} noDay={later} />
      <PlaceFields facilities={facilities} location={visit.location} facilityId={visit.facility?.id ?? ""} noHome={false} zone={timesZone} />
      {state?.error && <Refused error={state.error} />}
      {state?.warning && <AskFirst key={state.sent} warning={state.warning} title={w.checkFirst} label={w.acknowledge} />}
      <FormActions>
        <Link href={back} className="btn">{t.cancel}</Link>
        <Button type="submit" color="primary" disabled={pending}>
          {pending ? w.saving : w.save}
        </Button>
      </FormActions>
    </form>
  );
}
