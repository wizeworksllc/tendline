"use client";

import { Button } from "@wizeworks/silicaui-react";
import { SET_PASSWORD_HOURS, type StaffSummary } from "@tendline/contracts";
import { CheckboxesField, FormDialog, picked } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { inviteStaff, updateStaff } from "@/app/staff/actions";

/** PLAT-01: change one person's roles. */
export function RolesDialog({ person }: { person: StaffSummary }) {
  const { t, terms } = useWords();
  const w = t.settings.users;
  return (
    <FormDialog
      trigger={
        <Button size="sm" className="max-sm:min-h-11" aria-label={w.changeRolesFor(person.name)}>
          {w.changeRoles}
        </Button>
      }
      title={w.rolesFor(person.name)}
      description={w.rolesText}
      action={updateStaff.bind(null, person.id)}
      submitLabel={w.saveRoles}
    >
      {(v) => (
        <>
          <input type="hidden" name="roles-shown" value="1" />
          <CheckboxesField legend={w.roles} name="roles" options={terms.staffRole} checked={v ? picked(v.roles) : person.roles} />
        </>
      )}
    </FormDialog>
  );
}

/** PLAT-01: email someone a link to set a password. Asks first: it sends an email. */
export function InviteDialog({ person }: { person: StaffSummary }) {
  const { t } = useWords();
  const w = t.settings.users;
  const again = person.signIn === "invited";
  return (
    <FormDialog
      trigger={
        <Button size="sm" className="max-sm:min-h-11" aria-label={again ? w.newLinkTo(person.name) : w.inviteName(person.name)}>
          {again ? w.sendNewLink : w.invite}
        </Button>
      }
      title={again ? w.newLinkTitle(person.name) : w.inviteTitle(person.name)}
      description={
        <>
          {w.weEmail} <span className="font-semibold">{person.email}</span> {w.linkWorks(SET_PASSWORD_HOURS)} {again ? w.oldLinkStops : w.twoStep}
        </>
      }
      action={inviteStaff.bind(null, person.id)}
      submitLabel={again ? w.sendNewLink : w.sendInvite}
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}
