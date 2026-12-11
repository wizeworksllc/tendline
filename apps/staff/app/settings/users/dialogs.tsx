"use client";

import { Button } from "@wizeworks/silicaui-react";
import { SET_PASSWORD_HOURS, type StaffSummary } from "@tendline/contracts";
import { CheckboxesField, FormDialog, picked } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { inviteStaff, updateStaff } from "@/app/staff/actions";

/** PLAT-01: change one person's roles. */
export function RolesDialog({ person }: { person: StaffSummary }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" aria-label={`Change roles for ${person.name}`}>
          Change roles
        </Button>
      }
      title={`Roles for ${person.name}`}
      description="Roles decide what this person can open and whose clients they see. A person gets everything each of their roles allows."
      action={updateStaff.bind(null, person.id)}
      submitLabel="Save roles"
    >
      {(v) => (
        <>
          <input type="hidden" name="roles-shown" value="1" />
          <CheckboxesField legend="Roles" name="roles" options={words.staffRole} checked={v ? picked(v.roles) : person.roles} />
        </>
      )}
    </FormDialog>
  );
}

/** PLAT-01: email someone a link to set a password. Asks first: it sends an email. */
export function InviteDialog({ person }: { person: StaffSummary }) {
  const again = person.signIn === "invited";
  return (
    <FormDialog
      trigger={
        <Button size="sm" aria-label={`${again ? "Send a new sign-in link to" : "Invite"} ${person.name}`}>
          {again ? "Send new link" : "Invite"}
        </Button>
      }
      title={again ? `Send ${person.name} a new link?` : `Invite ${person.name} to sign in?`}
      description={
        <>
          We email <span className="font-semibold">{person.email}</span> a link to set a password. It works for {SET_PASSWORD_HOURS} hours.
          {again ? " The link sent before stops working." : " At their first sign-in they turn on two-step sign-in."}
        </>
      }
      action={inviteStaff.bind(null, person.id)}
      submitLabel={again ? "Send new link" : "Send invite"}
      size="sm"
    >
      {() => null}
    </FormDialog>
  );
}
