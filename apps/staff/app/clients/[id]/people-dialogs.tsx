"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import {
  CASE_ROLES, CONTACT_METHODS, CONTACT_RELATIONSHIPS, LANGUAGES, type ClientContact, type StaffMember,
} from "@tendline/contracts";
import { CheckboxesField, ChoiceField, FormDialog, picked, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { words } from "@/lib/words";
import {
  addTeamMember, archiveContact, contactImpact, endPortal, endTeamMember, invitePortal, saveContact, teamImpact,
} from "../people-actions";

const ROLES = Object.fromEntries(CASE_ROLES.map((r) => [r, words.caseRole[r]]));
const RELATIONSHIPS = Object.fromEntries(CONTACT_RELATIONSHIPS.map((r) => [r, words.contactRelationship[r]]));
const METHODS = Object.fromEntries(CONTACT_METHODS.map((m) => [m, words.contactMethod[m]]));
const LANGUAGE_NAMES = Object.fromEntries(LANGUAGES.map((l) => [l, words.language[l]]));

/** CLIENT-05: put someone on the client's team, with their role on the case. */
export function AddMemberDialog({ clientId, staff }: { clientId: string; staff: StaffMember[] }) {
  const people = Object.fromEntries([["", "Choose a person"], ...staff.map((s) => [s.id, `${s.name}, ${s.title}`])]);
  return (
    <FormDialog
      trigger={<Button>Add to team</Button>}
      title="Add someone to the team"
      description="They are on the case from today. Taking them off later keeps the record of when they worked on it."
      action={addTeamMember.bind(null, clientId)}
      submitLabel="Add to team"
    >
      {(v) => (
        <>
          <ChoiceField label="Person" name="staffId" options={people} defaultValue={v?.staffId ?? ""} />
          <ChoiceField label="Role on this case" name="role" options={ROLES} defaultValue={v?.role ?? "consultant"} />
          <TextField label="What they do" name="note" defaultValue={v?.note} maxLength={120} hint="A few words, for example Weekday visits" />
        </>
      )}
    </FormDialog>
  );
}

export function EndMemberButton({ clientId, memberId, name }: { clientId: string; memberId: string; name: string }) {
  return (
    <RemoveButton
      label="Take off team"
      title={`Take ${name} off this case?`}
      confirmLabel="Take off team"
      pendingLabel="Taking off…"
      cancelLabel={`Keep ${name.split(" ")[0]}`}
      impact={() => teamImpact(clientId, memberId)}
      remove={() => endTeamMember(clientId, memberId)}
    />
  );
}

/** CLIENT-01: add a contact, or change one. A release date is asked for only from someone who does not speak for the client. */
export function ContactDialog({ clientId, contact }: { clientId: string; contact?: ClientContact }) {
  return (
    <FormDialog
      trigger={contact ? <Button size="sm" variant="ghost">Edit</Button> : <Button>Add contact</Button>}
      title={contact ? `Edit ${contact.name}` : "Add a contact"}
      description="Texts never name the client or anything about their care."
      action={saveContact.bind(null, clientId, contact?.id ?? null)}
      submitLabel={contact ? "Save contact" : "Add contact"}
      size="lg"
    >
      {(v) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" name="name" defaultValue={v?.name ?? contact?.name} maxLength={120} required />
            <ChoiceField label="Relationship" name="relationship" options={RELATIONSHIPS} defaultValue={v?.relationship ?? contact?.relationship ?? "parent"} />
          </div>
          <TextField label="Who they are" name="detail" defaultValue={v?.detail ?? contact?.detail} maxLength={120} hint="For example Aunt, or Ms. Carter, case manager" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Phone" name="phone" type="tel" defaultValue={v?.phone ?? contact?.phone} maxLength={20} />
            <TextField label="Email" name="email" type="email" defaultValue={v?.email ?? contact?.email} maxLength={254} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Language" name="language" options={LANGUAGE_NAMES} defaultValue={v?.language ?? contact?.language ?? "en"} />
            <TextField
              label="Release ends"
              name="releaseExpiresOn"
              type="date"
              defaultValue={v?.releaseExpiresOn ?? contact?.releaseExpiresOn}
              hint="Leave empty for a guardian, parent or conservator, or when no release is signed"
            />
          </div>
          <CheckboxesField
            legend="May be reached by"
            name="contactBy"
            options={METHODS}
            checked={v ? picked(v.contactBy) : (contact?.contactBy ?? ["call"])}
          />
        </>
      )}
    </FormDialog>
  );
}

export function RemoveContactButton({ clientId, contact }: { clientId: string; contact: ClientContact }) {
  return (
    <RemoveButton
      label="Remove"
      title={`Remove ${contact.name} from the contacts?`}
      confirmLabel="Remove contact"
      pendingLabel="Removing…"
      cancelLabel="Keep contact"
      impact={() => contactImpact(clientId, contact.id)}
      remove={() => archiveContact(clientId, contact.id)}
    />
  );
}

/** PORTAL-01: lets a contact into the family portal. The email they get names no client. */
export function PortalInviteButton({ clientId, contact }: { clientId: string; contact: ClientContact }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        size="sm"
        loading={pending}
        onClick={() => {
          setError(null);
          start(async () => setError(await invitePortal(clientId, contact.id)));
        }}
      >
        {pending ? "Inviting…" : "Invite"}
      </Button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </span>
  );
}

/** PORTAL-01: ends a contact's portal access. Asks first, saying what changes. */
export function PortalOffButton({ clientId, contact }: { clientId: string; contact: ClientContact }) {
  return (
    <RemoveButton
      label="Turn off"
      title={`Turn off portal access for ${contact.name}?`}
      confirmLabel="Turn off access"
      pendingLabel="Turning off…"
      cancelLabel="Keep access"
      impact={async () => ({
        lines: [
          { tone: "main" as const, result: `${contact.name} can no longer sign in to the portal`, detail: "If they are signed in now, they are signed out." },
          { tone: "none" as const, result: "Nothing else changes", detail: "Plans they already signed stay signed. You can invite them again later." },
        ],
        error: null,
      })}
      remove={() => endPortal(clientId, contact.id)}
    />
  );
}
