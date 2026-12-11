"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { AgencyProfile } from "@tendline/contracts";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateProfile } from "./actions";

export function EditProfileDialog({ profile }: { profile: AgencyProfile }) {
  const { t } = useWords();
  const w = t.settings.general;
  return (
    <FormDialog
      trigger={<Button>{t.common.edit}</Button>}
      title={w.editDetails}
      action={updateProfile}
      submitLabel={w.saveDetails}
    >
      {(v) => (
        <>
          <TextField label={w.legalName} name="legalName" defaultValue={v?.legalName ?? profile.legalName ?? ""} maxLength={200} hint={w.legalNameHint} />
          <TextField label={w.mainPhone} name="mainPhone" type="tel" defaultValue={v?.mainPhone ?? profile.mainPhone ?? ""} maxLength={40} />
          <TextField
            label={w.mailingAddress}
            name="mailingAddress"
            defaultValue={v?.mailingAddress ?? profile.mailingAddress ?? ""}
            maxLength={200}
            hint={w.mailingAddressHint}
          />
          <TextField
            label={w.referralEmail}
            name="referralEmail"
            type="email"
            defaultValue={v?.referralEmail ?? profile.referralEmail ?? ""}
            maxLength={200}
            hint={w.referralEmailHint}
          />
        </>
      )}
    </FormDialog>
  );
}
