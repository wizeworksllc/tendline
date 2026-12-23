"use client";

import { useState, useTransition } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { CASE_ROLES, type ClientContact, type StaffMember } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { RemoveButton } from "@/components/remove-button";
import { useWords } from "@/components/lang";
import {
  addTeamMember, archiveContact, contactImpact, endPortal, endTeamMember, invitePortal, teamImpact,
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
      cancelLabel={w.keep}
      impact={() => teamImpact(clientId, memberId)}
      remove={() => endTeamMember(clientId, memberId)}
    />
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
