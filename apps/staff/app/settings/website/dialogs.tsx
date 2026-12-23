"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { WebsiteSettings } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateWebsite } from "./actions";

/** WEB-07: the footer's own details. Words the public reads are asked for in English and Spanish together. */
export function EditWebsiteDialog({ website }: { website: WebsiteSettings }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{t.common.edit}</Button>} title={w.editFooter} action={updateWebsite} submitLabel={w.saveFooter} size="lg">
      {(v) => (
        <>
          <TextField
            label={w.publicEmail}
            name="publicEmail"
            type="email"
            defaultValue={v?.publicEmail ?? website.publicEmail ?? ""}
            maxLength={200}
            hint={w.publicEmailHint}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label={s.inEnglish(w.phoneHours)} name="phoneHoursEn" defaultValue={v?.phoneHoursEn ?? website.phoneHours?.en ?? ""} maxLength={80} hint={w.phoneHoursHint} />
            {/* The example is in the language the field asks for. */}
            <TextField label={s.inSpanish(w.phoneHours)} name="phoneHoursEs" defaultValue={v?.phoneHoursEs ?? website.phoneHours?.es ?? ""} maxLength={80} hint="Por ejemplo: Entre semana, de 8 a. m. a 5 p. m." />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextAreaField label={s.inEnglish(w.tagline)} name="taglineEn" rows={3} defaultValue={v?.taglineEn ?? website.tagline?.en ?? ""} maxLength={240} hint={w.taglineHint} />
            <TextAreaField label={s.inSpanish(w.tagline)} name="taglineEs" rows={3} defaultValue={v?.taglineEs ?? website.tagline?.es ?? ""} maxLength={240} />
          </div>
          <TextField
            label={w.bcbaCertificate}
            name="bcbaCertificate"
            mono
            defaultValue={v?.bcbaCertificate ?? website.bcbaCertificate ?? ""}
            maxLength={20}
            hint={w.certificateHint}
          />
        </>
      )}
    </FormDialog>
  );
}
