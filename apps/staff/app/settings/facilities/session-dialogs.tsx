"use client";

import { Button } from "@wizeworks/silicaui-react";
import { PRIVATE_PAY_SERVICES, type FacilitySession, type VisitOptions } from "@tendline/contracts";
import { words } from "@/lib/words";
import { ChoiceField, FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { StaffChoice, WhenFields } from "../../visits/dialogs";
import { cancelSession, moveSession, scheduleSession } from "./actions";

const SERVICES = Object.fromEntries(PRIVATE_PAY_SERVICES.map((x) => [x, words.service[x]]));
const TOPIC_HINT = "What is taught or reviewed. It prints on the invoice, so never name a client.";

function SessionFields({ v, s, staff, today }: { v: Record<string, string> | null; s?: FacilitySession; staff: VisitOptions["staff"]; today: string }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <StaffChoice staff={staff} defaultValue={v?.staffId ?? s?.staff.id ?? ""} />
        <ChoiceField label="Service" name="service" options={SERVICES} defaultValue={v?.service ?? s?.service ?? "training"} />
      </div>
      <TextField label="Topic" name="topic" defaultValue={v?.topic ?? s?.topic ?? ""} maxLength={200} hint={TOPIC_HINT} />
      <WhenFields day={v?.day ?? s?.scheduledStart.day ?? today} start={v?.start ?? s?.scheduledStart.time ?? "09:00"} end={v?.end ?? s?.scheduledEnd.time ?? "11:00"} />
    </>
  );
}

/** VISIT-10: book training or consulting for the facility's staff. No client. */
export function ScheduleSessionDialog({ facility, staff, today }: { facility: { id: string; name: string }; staff: VisitOptions["staff"]; today: string }) {
  return (
    <FormDialog
      trigger={<Button>Schedule session</Button>}
      title={`Schedule a session at ${facility.name}`}
      description="Training or consulting for the facility's staff. It checks in with no card, by the facility's address, and is billed to the facility by its hours."
      action={scheduleSession.bind(null, facility.id)}
      submitLabel="Schedule"
      size="lg"
    >
      {(v) => <SessionFields v={v} staff={staff} today={today} />}
    </FormDialog>
  );
}

export function MoveSessionDialog({ session, staff, today }: { session: FacilitySession; staff: VisitOptions["staff"]; today: string }) {
  return (
    <FormDialog
      trigger={<Button size="sm">Change</Button>}
      title="Change this session"
      action={moveSession.bind(null, session.id, session.facility.id)}
      submitLabel="Save"
      size="lg"
    >
      {(v) => <SessionFields v={v} s={session} staff={staff} today={today} />}
    </FormDialog>
  );
}

export function CancelSessionDialog({ session }: { session: FacilitySession }) {
  return (
    <FormDialog
      trigger={<Button size="sm" variant="ghost" color="error">Cancel</Button>}
      title="Cancel this session"
      description="The session stays on the record as cancelled, with your reason. Nothing is billed."
      action={cancelSession.bind(null, session.id, session.facility.id)}
      submitLabel="Cancel session"
      submitColor="error"
      closeLabel="Keep session"
      size="sm"
    >
      {(v) => <TextAreaField label="Reason" name="cancelReason" defaultValue={v?.cancelReason} maxLength={500} />}
    </FormDialog>
  );
}
