"use client";

import { Button } from "@wizeworks/silicaui-react";
import type { WebsiteSettings } from "@tendline/contracts";
import { FormDialog, TextAreaField, TextField } from "@/components/form-dialog";
import { updateWebsite } from "./actions";

/** WEB-07: the footer's own details. Words the public reads are asked for in English and Spanish together. */
export function EditWebsiteDialog({ website }: { website: WebsiteSettings }) {
  return (
    <FormDialog trigger={<Button>Edit</Button>} title="Edit website footer" action={updateWebsite} submitLabel="Save footer" size="lg">
      {(v) => (
        <>
          <TextField
            label="Public email"
            name="publicEmail"
            type="email"
            defaultValue={v?.publicEmail ?? website.publicEmail ?? ""}
            maxLength={200}
            hint="Shown on the website. The footer asks people not to email client details."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Phone hours in English" name="phoneHoursEn" defaultValue={v?.phoneHoursEn ?? website.phoneHours?.en ?? ""} maxLength={80} hint="For example: Weekdays 8 AM to 5 PM" />
            <TextField label="Phone hours in Spanish" name="phoneHoursEs" defaultValue={v?.phoneHoursEs ?? website.phoneHours?.es ?? ""} maxLength={80} hint="Por ejemplo: Entre semana, de 8 a. m. a 5 p. m." />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextAreaField label="Tagline in English" name="taglineEn" rows={3} defaultValue={v?.taglineEn ?? website.tagline?.en ?? ""} maxLength={240} hint="Who you serve and where, in one or two sentences" />
            <TextAreaField label="Tagline in Spanish" name="taglineEs" rows={3} defaultValue={v?.taglineEs ?? website.tagline?.es ?? ""} maxLength={240} />
          </div>
          <TextField
            label="BCBA certificate number"
            name="bcbaCertificate"
            mono
            defaultValue={v?.bcbaCertificate ?? website.bcbaCertificate ?? ""}
            maxLength={20}
            hint="Your clinical lead's number from the BACB registry, which anyone can look up"
          />
        </>
      )}
    </FormDialog>
  );
}
