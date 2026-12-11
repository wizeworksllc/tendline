"use client";

import { Button } from "@wizeworks/silicaui-react";
import { AGENCY_TIME_ZONES } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { Plus } from "@tendline/ui/icons";
import { createTenant } from "@/app/actions";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";

const LANGS = { en: terms("en").language.en, es: terms("en").language.es };
const ZONES = Object.fromEntries(AGENCY_TIME_ZONES.map((z) => [z, consoleWords.timeZone[z]]));

/** TEN-07: a new agency starts in "Setting up". Its address and first Owner come next, on its page. */
export function NewTenantDialog() {
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          New tenant
        </Button>
      }
      title="New tenant"
      description="The agency starts in Setting up. Nobody can sign in until you add its staff app address and invite its first Owner."
      action={createTenant}
      submitLabel="Create tenant"
    >
      {(v) => (
        <>
          <TextField label="Agency name" name="name" required maxLength={120} defaultValue={v?.name} />
          <TextField
            label="Short name"
            name="slug"
            required
            mono
            maxLength={31}
            defaultValue={v?.slug}
            hint="Lowercase letters, numbers and dashes. Used in addresses such as app.short-name.tendline.app. It can't change later."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField label="Default language" name="defaultLanguage" options={LANGS} defaultValue={v?.defaultLanguage ?? "en"} />
            <ChoiceField label="Time zone" name="timeZone" options={ZONES} defaultValue={v?.timeZone ?? "America/Los_Angeles"} />
          </div>
        </>
      )}
    </FormDialog>
  );
}
