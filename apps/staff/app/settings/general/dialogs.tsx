"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { AgencyProfile } from "@tendline/contracts";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateProfile, updateSetup } from "./actions";

export function EditProfileDialog({ profile }: { profile: AgencyProfile }) {
  const { t } = useWords();
  const w = t.settings.general;
  return (
    <FormDialog
      trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editDetails}>{t.common.edit}</Button>}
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

export interface Setup {
  displayName: string;
  crisisLine: string | null;
  timeZone: string;
  defaultLanguage: "en" | "es";
}

/** PLAT-07: the name people see, the crisis line, the time zone and the default language. The page names the choices. */
export function EditSetupDialog({ setup, zones, languages }: { setup: Setup; zones: Record<string, string>; languages: Record<string, string> }) {
  const { t } = useWords();
  const w = t.settings.general;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11" aria-label={w.editSetupTitle}>{t.common.edit}</Button>} title={w.editSetupTitle} action={updateSetup} submitLabel={w.saveSetup}>
      {(v) => (
        <>
          <TextField label={w.nameSeen} name="displayName" defaultValue={v?.displayName ?? setup.displayName} maxLength={120} required hint={w.nameSeenHint} />
          <TextField label={w.crisisLine} name="crisisLine" type="tel" defaultValue={v?.crisisLine ?? setup.crisisLine ?? ""} maxLength={40} hint={w.crisisLineHint} />
          <ChoiceField label={w.timeZone} name="timeZone" options={zones} defaultValue={v?.timeZone ?? setup.timeZone} hint={w.timeZoneHint} />
          <ChoiceField label={w.defaultLanguage} name="defaultLanguage" options={languages} defaultValue={v?.defaultLanguage ?? setup.defaultLanguage} hint={w.defaultLanguageHint} />
        </>
      )}
    </FormDialog>
  );
}
