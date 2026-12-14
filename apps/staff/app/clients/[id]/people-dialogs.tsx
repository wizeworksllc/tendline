"use client";

import { useState, useTransition } from "react";
import { Button, Checkbox } from "@wizeworks/silicaui-react";
import {
  CASE_ROLES, CONTACT_METHODS, CONTACT_RELATIONSHIPS, LANGUAGES, type ClientContact, type Language, type StaffMember,
} from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, picked, DateTextField, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { useWords } from "@/components/lang";
import {
  addTeamMember, archiveContact, contactImpact, endPortal, endTeamMember, invitePortal, saveContact, teamImpact,
} from "../people-actions";

/** Words for each value, in the list's own order. */
const named = <K extends string>(keys: readonly K[], names: Record<K, string>) => Object.fromEntries(keys.map((k) => [k, names[k]]));

/** CLIENT-05: put someone on the client's team, with their role on the case. */
export function AddMemberDialog({ clientId, staff }: { clientId: string; staff: StaffMember[] }) {
  const { t, terms } = useWords();
  const w = t.clients.team;
  const people = Object.fromEntries([["", w.choose], ...staff.map((s) => [s.id, `${s.name}, ${s.title}`])]);
  return (
    <FormDialog
      trigger={<Button>{w.add}</Button>}
      title={w.addTitle}
      description={w.addText}
      action={addTeamMember.bind(null, clientId)}
      submitLabel={w.add}
    >
      {(v) => (
        <>
          <ChoiceField label={w.person} name="staffId" options={people} defaultValue={v?.staffId ?? ""} />
          <ChoiceField label={w.roleOnCase} name="role" options={named(CASE_ROLES, terms.caseRole)} defaultValue={v?.role ?? "consultant"} />
          <TextField label={w.note} name="note" defaultValue={v?.note} maxLength={120} hint={w.noteHint} />
        </>
      )}
    </FormDialog>
  );
}

export function EndMemberButton({ clientId, memberId, name }: { clientId: string; memberId: string; name: string }) {
  const { t } = useWords();
  const w = t.clients.team;
  return (
    <RemoveButton
      label={w.takeOff}
      title={w.takeOffTitle(name)}
      confirmLabel={w.takeOff}
      pendingLabel={w.takingOff}
      cancelLabel={w.keep(name.split(" ")[0]!)}
      impact={() => teamImpact(clientId, memberId)}
      remove={() => endTeamMember(clientId, memberId)}
    />
  );
}

/**
 * CLIENT-01: add a contact, or change one. A release date is asked for only from someone who does not speak for the client.
 * A new contact starts in the client's home language: the family most often shares it.
 */
export function ContactDialog({ clientId, contact, homeLanguage }: { clientId: string; contact?: ClientContact; homeLanguage?: Language }) {
  const { t, terms } = useWords();
  const w = t.clients.contacts;
  const k = t.clients.field;
  return (
    <FormDialog
      trigger={contact ? <Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button> : <Button>{w.add}</Button>}
      title={contact ? w.editTitle(contact.name) : w.addTitle}
      description={w.dialogText}
      action={saveContact.bind(null, clientId, contact?.id ?? null)}
      submitLabel={contact ? w.save : w.add}
      size="lg"
    >
      {(v) => (
        <>
          <ContactFields v={v} contact={contact} />
          <TextField label={w.detail} name="detail" defaultValue={v?.detail ?? contact?.detail} maxLength={120} hint={w.detailHint} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={k.phone} name="phone" type="tel" defaultValue={v?.phone ?? contact?.phone} maxLength={20} />
            <TextField label={k.email} name="email" type="email" defaultValue={v?.email ?? contact?.email} maxLength={254} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChoiceField label={k.language} name="language" options={named(LANGUAGES, terms.language)} defaultValue={v?.language ?? contact?.language ?? homeLanguage ?? "en"} />
            <DateTextField mode="pick"
              label={w.releaseEnds}
              name="releaseExpiresOn"
              defaultValue={v?.releaseExpiresOn ?? contact?.releaseExpiresOn}
              hint={w.releaseHint}
            />
          </div>
          <CheckboxesField
            legend={w.reachedBy}
            name="contactBy"
            options={named(CONTACT_METHODS, terms.contactMethod)}
            checked={v ? picked(v.contactBy) : (contact?.contactBy ?? ["call"])}
          />
        </>
      )}
    </FormDialog>
  );
}

/** Name and relationship, and for a facility contact the house manager tick (PORTAL-04). */
function ContactFields({ v, contact }: { v: Record<string, string> | null | undefined; contact?: ClientContact }) {
  const { t, terms } = useWords();
  const w = t.clients.contacts;
  const k = t.clients.field;
  const [relationship, setRelationship] = useState(v?.relationship ?? contact?.relationship ?? "parent");
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label={k.name} name="name" defaultValue={v?.name ?? contact?.name} maxLength={120} required />
        <ChoiceField label={w.relationship} name="relationship" options={named(CONTACT_RELATIONSHIPS, terms.contactRelationship)} defaultValue={v?.relationship ?? contact?.relationship ?? "parent"} onChange={setRelationship} />
      </div>
      {relationship === "facility" && (
        <div className="flex flex-col gap-1">
          <Checkbox name="houseManager" value="yes" defaultChecked={v ? v.houseManager === "yes" : (contact?.houseManager ?? false)} color="primary">
            {w.houseManager}
          </Checkbox>
          <p className="field-description ps-7">{w.houseManagerHint}</p>
        </div>
      )}
    </>
  );
}

export function RemoveContactButton({ clientId, contact }: { clientId: string; contact: ClientContact }) {
  const { t } = useWords();
  const w = t.clients.contacts;
  return (
    <RemoveButton
      label={t.common.remove}
      title={w.removeTitle(contact.name)}
      confirmLabel={w.removeConfirm}
      pendingLabel={t.clients.field.removing}
      cancelLabel={w.removeKeep}
      impact={() => contactImpact(clientId, contact.id)}
      remove={() => archiveContact(clientId, contact.id)}
    />
  );
}

/** PORTAL-01: lets a contact into the family portal. The email they get names no client. */
export function PortalInviteButton({ clientId, contact }: { clientId: string; contact: ClientContact }) {
  const { t } = useWords();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        size="sm"
        className="max-sm:min-h-11"
        loading={pending}
        onClick={() => {
          setError(null);
          start(async () => setError(await invitePortal(clientId, contact.id)));
        }}
      >
        {pending ? t.clients.contacts.inviting : t.clients.contacts.invite}
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

/** PORTAL-01: ends a contact's portal access. Asks first, saying what changes. */
export function PortalOffButton({ clientId, contact }: { clientId: string; contact: ClientContact }) {
  const { t } = useWords();
  const w = t.clients.contacts;
  return (
    <RemoveButton
      label={w.turnOff}
      title={w.turnOffTitle(contact.name)}
      confirmLabel={w.turnOffConfirm}
      pendingLabel={w.turningOff}
      cancelLabel={w.keepAccess}
      impact={async () => ({
        lines: [
          { tone: "main" as const, result: w.signedOut(contact.name), detail: w.signedOutDetail },
          { tone: "none" as const, result: w.nothingElse, detail: w.nothingElseDetail },
        ],
        error: null,
      })}
      remove={() => endPortal(clientId, contact.id)}
    />
  );
}
