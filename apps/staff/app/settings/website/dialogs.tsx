"use client";

import type { WebsiteSettings } from "@tendline/contracts";
import { TextAreaField, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { updateWebsite } from "./actions";

/** WEB-07 (D-131): the footer's own details, six fields, so a form page. Words the public reads are asked for in English and Spanish together. */
export function WebsiteFooterForm({ website }: { website: WebsiteSettings }) {
  const { t } = useWords();
  const s = t.settings;
  const w = s.website;
  const back = "/settings/website";
  return (
    <PageForm action={updateWebsite} submitLabel={w.saveFooter} cancelHref={back} done={back}>
      {(v) => (
        <>
          <FormSection id="footer-reach" title={w.footerReach}>
            <TextField label={w.publicEmail} name="publicEmail" type="email" defaultValue={v?.publicEmail ?? website.publicEmail ?? ""} maxLength={200} hint={w.publicEmailHint} />
            <FieldPair>
              <TextField label={s.inEnglish(w.phoneHours)} name="phoneHoursEn" defaultValue={v?.phoneHoursEn ?? website.phoneHours?.en ?? ""} maxLength={80} hint={w.phoneHoursHint} />
              <TextField label={s.inSpanish(w.phoneHours)} name="phoneHoursEs" defaultValue={v?.phoneHoursEs ?? website.phoneHours?.es ?? ""} maxLength={80} hint={w.phoneHoursHintEs} />
            </FieldPair>
          </FormSection>
          <FormSection id="footer-about" title={w.footerAbout}>
            <FieldPair>
              <TextAreaField label={s.inEnglish(w.tagline)} name="taglineEn" rows={3} defaultValue={v?.taglineEn ?? website.tagline?.en ?? ""} maxLength={240} hint={w.taglineHint} />
              <TextAreaField label={s.inSpanish(w.tagline)} name="taglineEs" rows={3} defaultValue={v?.taglineEs ?? website.tagline?.es ?? ""} maxLength={240} />
            </FieldPair>
            <TextField label={w.bcbaCertificate} name="bcbaCertificate" mono defaultValue={v?.bcbaCertificate ?? website.bcbaCertificate ?? ""} maxLength={20} hint={w.certificateHint} />
          </FormSection>
        </>
      )}
    </PageForm>
  );
}
