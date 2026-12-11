"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { AgencyProfile } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { updateProfile } from "./actions";

export function EditProfileDialog({ profile }: { profile: AgencyProfile }) {
  return (
    <FormDialog
      trigger={<Button>Edit</Button>}
      title="Edit agency details"
      action={updateProfile}
      submitLabel="Save details"
    >
      {(v) => (
        <>
          <TextField label="Legal name" name="legalName" defaultValue={v?.legalName ?? profile.legalName ?? ""} maxLength={200} hint="As it appears on invoices" />
          <TextField label="Main phone" name="mainPhone" type="tel" defaultValue={v?.mainPhone ?? profile.mainPhone ?? ""} maxLength={40} />
          <TextField
            label="Mailing address"
            name="mailingAddress"
            defaultValue={v?.mailingAddress ?? profile.mailingAddress ?? ""}
            maxLength={200}
            hint="On one line, for example 100 Example Way, Fresno, CA 93721"
          />
          <TextField
            label="Referral email"
            name="referralEmail"
            type="email"
            defaultValue={v?.referralEmail ?? profile.referralEmail ?? ""}
            maxLength={200}
            hint="Where notices of a new referral from the website go"
          />
        </>
      )}
    </FormDialog>
  );
}
