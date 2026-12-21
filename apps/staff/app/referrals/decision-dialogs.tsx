"use client";

import { useState } from "react";
import { Alert, Button, Checkbox, Fieldset, FieldsetLegend } from "@wizeworks/silicaui-react";
import { DECLINE_REASONS, REFERRAL_CONTACT_STEPS, WAITLIST_REASONS, type ReferralContactHow, type ReferralContactWho, type ReferralDetail } from "@tendline/contracts";
import { Check, Info } from "@tendline/ui/icons";
import { MoreMenu } from "@tendline/ui/more-menu";
import { CheckboxesField, ChoiceField, DateTextField, FormDialog, RadiosField, TextAreaField, picked } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { fullName } from "@/lib/clients";
import { useOpenLink } from "@/lib/use-open-link";
import { shiftDay } from "@/lib/visits";
import { acceptReferral, declineReferral, logContact, waitlistReferral } from "./actions";
import { OPEN, pick, spoken } from "./referrals";

type Sent = Record<string, string> | null;

/** A tick, with what it does under it. */
const choice = (title: string, text: string) => (
  <span className="flex flex-col">
    <span className="font-semibold">{title}</span>
    <span className="text-sm text-secondary">{text}</span>
  </span>
);

/** Who does the next step: the person who opened the form, until they say otherwise. */
function DoerField({ label, r, me, v }: { label: string; r: ReferralDetail; me: string | null; v: Sent }) {
  const w = useWords().t.clients.referrals;
  const mine = r.people.find((p) => p.id === me)?.id ?? "";
  return <ChoiceField label={label} name="staffId" options={{ "": w.contact.anyone, ...Object.fromEntries(r.people.map((p) => [p.id, p.name])) }} defaultValue={v?.staffId ?? mine} />;
}

/** REF-05 (D-117): only a talk with the coordinator stops the clock, so the form says what each answer does. */
function ContactFields({ r, me, v }: { r: ReferralDetail; me: string | null; v: Sent }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals.contact;
  const [who, setWho] = useState<ReferralContactWho>("coordinator");
  const [how, setHow] = useState<ReferralContactHow>("phone");
  const [reached, setReached] = useState<"yes" | "no" | "">("");
  const byEmail = how === "email";
  const coordinator = who === "coordinator";
  const running = r.status === "new";
  const stops = running ? w.stops : r.status === "waitlisted" ? w.leavesWaitlist : undefined;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChoiceField
          label={w.who}
          name="who"
          options={{ coordinator: r.coordinator.name, guardian: r.guardianName ?? terms.referralContactWho.guardian } satisfies Record<ReferralContactWho, string>}
          defaultValue={v?.who ?? "coordinator"}
          onChange={(x) => setWho(x as ReferralContactWho)}
        />
        <ChoiceField label={w.how} name="how" options={terms.referralContactHow} defaultValue={v?.how ?? "phone"} onChange={(x) => setHow(x as ReferralContactHow)} />
      </div>
      {/* An email to the family is only that: nobody asks if they talked. */}
      {(coordinator || !byEmail) && (
        <RadiosField
          legend={byEmail ? w.answered : w.talked}
          name="reached"
          options={[
            { value: "yes", label: byEmail ? w.yesEmail : w.yes, hint: coordinator ? stops : undefined },
            { value: "no", label: byEmail ? w.noEmail : w.no, hint: coordinator && running ? w.runs : undefined },
          ]}
          value={reached}
          onChange={setReached}
        />
      )}
      {!coordinator && running && <p className="text-sm text-secondary">{w.family}</p>}
      <TextAreaField label={reached === "yes" ? w.agreed : w.said} name="note" defaultValue={v?.note} maxLength={1000} rows={3} />
      <Fieldset className="flex flex-col gap-4 border-t border-base-200 pt-4">
        <FieldsetLegend className="float-left">{w.next}</FieldsetLegend>
        <ChoiceField label={w.what} name="step" options={pick(REFERRAL_CONTACT_STEPS, terms.referralNextStep)} defaultValue={v?.step ?? "call_back"} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateTextField mode="pick" label={w.on} name="on" defaultValue={v?.on ?? r.nextWorkday} min={r.today} required />
          <DoerField label={w.by} r={r} me={me} v={v} />
        </div>
      </Fieldset>
    </>
  );
}

/** D-117: tell the coordinator by email, or say to call when there is no address. */
function TellCoordinator({ r, v }: { r: ReferralDetail; v: Sent }) {
  const w = useWords().t.clients.referrals;
  if (!r.coordinator.email) {
    return (
      <Alert color="info" variant="soft" role="note">
        <Info aria-hidden />
        {w.noEmail(r.coordinator.name)}
      </Alert>
    );
  }
  return (
    <Checkbox name="email" value="yes" defaultChecked={v ? "email" in v : true} color="primary" className="items-start max-sm:min-h-11">
      {choice(w.tell(r.coordinator.name), w.tellText(r.reference, r.firstName))}
    </Checkbox>
  );
}

/** REF-06: the services and the BCBA. The person's details come from the referral, so nothing is typed again. */
function AcceptFields({ r, v }: { r: ReferralDetail; v: Sent }) {
  const { lang, t, terms, f } = useWords();
  const w = t.clients.referrals.accept;
  const k = t.clients.field;
  const match = r.existingClient;
  const [same, setSame] = useState("");
  const [bcba, setBcba] = useState("");
  const adds = match !== null && (match.by === "uci" || same === match.id);
  const chosen = r.bcbas.find((b) => b.id === bcba);
  const carries = w.carries(r.files.length, adds ? null : r.guardianName, r.guardianToContact);
  return (
    <>
      {match?.by === "name" && (
        <>
          <input type="hidden" name="askSame" value="yes" />
          <RadiosField
            legend={w.same}
            text={w.sameText(fullName(match), f.date(match.dob))}
            name="same"
            options={[
              { value: match.id, label: w.sameYes },
              { value: "no", label: w.sameNo },
            ]}
            value={same}
            onChange={setSame}
          />
        </>
      )}
      <CheckboxesField legend={w.services} name="services" options={terms.serviceLong} checked={v ? picked(v.services) : [...new Set([...(match?.by === "uci" ? match.services : []), r.service])]} />
      <ChoiceField
        label={k.bcba}
        name="bcbaId"
        options={{ "": adds ? w.keepBcba : k.notAssignedYet, ...Object.fromEntries(r.bcbas.map((b) => [b.id, b.name])) }}
        defaultValue={v?.bcbaId ?? ""}
        hint={chosen && w.bcbaHint(chosen.languages.map((l) => spoken(l, lang)).join(", "), chosen.region, chosen.clients)}
        onChange={setBcba}
      />
      <Fieldset className="flex flex-col gap-3 border-t border-base-200 pt-4">
        <FieldsetLegend className="float-left">{w.then}</FieldsetLegend>
        <Checkbox name="task" value="yes" defaultChecked={v ? "task" in v : true} color="primary" className="items-start max-sm:min-h-11">
          {choice(w.task, w.taskText(f.shortDay(r.nextWorkday)))}
        </Checkbox>
        <TellCoordinator r={r} v={v} />
      </Fieldset>
      {carries && (
        <Alert color="info" variant="soft" role="note">
          <Info aria-hidden />
          {carries}
        </Alert>
      )}
    </>
  );
}

function ReasonFields({ reasons, v }: { reasons: Record<string, string>; v: Sent }) {
  const w = useWords().t.clients.referrals;
  const [reason, setReason] = useState("");
  return (
    <>
      <ChoiceField label={w.whyAsk} name="reason" options={{ "": w.chooseReason, ...reasons }} defaultValue={v?.reason ?? ""} hint={w.whyHint} onChange={setReason} />
      {/* "Another reason" says nothing by itself, so it needs the note. */}
      <TextAreaField label={w.teamNote} name="note" defaultValue={v?.note} maxLength={1000} rows={3} hint={w.teamNoteHint} required={reason === "other"} />
    </>
  );
}

/**
 * REF-05, REF-06 (D-117): what the office can do with an open referral: log a
 * contact or accept, and under More the waitlist and the decline. On a phone the
 * buttons stay in reach above the dock.
 */
export function ReferralActions({ referral: r, me }: { referral: ReferralDetail; me: string | null }) {
  const { t, terms } = useWords();
  const w = t.clients.referrals;
  const [contact, setContact] = useOpenLink(OPEN.contact);
  const [form, setForm] = useState<"waitlist" | "decline" | null>(null);
  const shut = (open: boolean) => !open && setForm(null);
  const match = r.existingClient;
  return (
    <div className="flex gap-2.5 max-md:fixed max-md:inset-x-0 max-md:bottom-16 max-md:z-10 max-md:border-t max-md:border-base-300 max-md:bg-base-100 max-md:px-4 max-md:py-3 max-md:*:flex-1">
      <FormDialog open={contact} onOpenChange={setContact} trigger={<Button>{w.contact.action}</Button>} title={w.contact.action} description={fullName(r)} action={logContact.bind(null, r.id)} submitLabel={w.contact.submit}>
        {(v) => <ContactFields r={r} me={me} v={v} />}
      </FormDialog>
      <FormDialog
        trigger={
          <Button color="primary">
            <Check aria-hidden />
            {w.accept.action}
          </Button>
        }
        title={w.accept.title}
        description={match?.by === "uci" ? w.accept.addText(fullName(match)) : w.accept.newText(fullName(r))}
        action={acceptReferral.bind(null, r.id)}
        submitLabel={w.accept.title}
        size="lg"
      >
        {(v) => <AcceptFields r={r} v={v} />}
      </FormDialog>
      <MoreMenu
        label={t.common.more}
        items={[
          { label: r.status === "waitlisted" ? w.waitlist.again : w.waitlist.action, onSelect: () => setForm("waitlist") },
          { label: w.decline.action, onSelect: () => setForm("decline"), danger: true },
        ]}
      />
      <FormDialog open={form === "waitlist"} onOpenChange={shut} title={w.waitlist.title} description={fullName(r)} action={waitlistReferral.bind(null, r.id)} submitLabel={w.waitlist.submit}>
        {(v) => (
          <>
            <ReasonFields reasons={pick(WAITLIST_REASONS, terms.referralReason)} v={v} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DateTextField mode="pick" label={w.waitlist.lookAgain} name="lookAgainOn" defaultValue={v?.lookAgainOn} min={shiftDay(r.today, 1)} hint={w.waitlist.lookAgainHint} required />
              <DoerField label={w.waitlist.by} r={r} me={me} v={v} />
            </div>
            <TellCoordinator r={r} v={v} />
          </>
        )}
      </FormDialog>
      <FormDialog
        open={form === "decline"}
        onOpenChange={shut}
        title={w.decline.title}
        description={`${fullName(r)}. ${w.decline.final}`}
        action={declineReferral.bind(null, r.id)}
        submitLabel={w.decline.title}
        submitColor="error"
      >
        {(v) => (
          <>
            <ReasonFields reasons={pick(DECLINE_REASONS, terms.referralReason)} v={v} />
            <TellCoordinator r={r} v={v} />
          </>
        )}
      </FormDialog>
    </div>
  );
}
