"use client";

import { useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { AGENCY_TIME_ZONES, suggestTenantSlug, TENANT_SLUG_MAX } from "@tendline/contracts";
import { consoleWords, terms } from "@tendline/i18n";
import { Plus } from "@tendline/ui/icons";
import { createTenant } from "@/app/actions";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";

const LANGS = { en: terms("en").language.en, es: terms("en").language.es };
const ZONES = Object.fromEntries(AGENCY_TIME_ZONES.map((z) => [z, consoleWords.timeZone[z]]));

/**
 * The short name follows the agency's name as it is typed (suggestTenantSlug)
 * until the operator changes it by hand; after that it is theirs.
 */
function Fields({ v }: { v?: Record<string, string> | null }) {
  const [name, setName] = useState(v?.name ?? "");
  const [slug, setSlug] = useState(v?.slug ?? "");
  const [own, setOwn] = useState(!!v?.slug);
  return (
    <>
      <TextField
        label="Agency name"
        name="name"
        required
        maxLength={120}
        value={name}
        onChange={(n) => {
          setName(n);
          if (!own) setSlug(suggestTenantSlug(n));
        }}
      />
      <TextField
        label="Short name"
        name="slug"
        required
        mono
        maxLength={TENANT_SLUG_MAX}
        value={slug}
        onChange={(s) => {
          setSlug(s);
          setOwn(s !== "");
        }}
        hint="Filled in from the agency's name; change it if you like. Lowercase letters, numbers and dashes. Used in addresses such as app.short-name.tendline.app. It can't change later."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <ChoiceField label="Default language" name="defaultLanguage" options={LANGS} defaultValue={v?.defaultLanguage ?? "en"} />
        <ChoiceField label="Time zone" name="timeZone" options={ZONES} defaultValue={v?.timeZone ?? "America/Los_Angeles"} />
      </div>
    </>
  );
}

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
      title={consoleWords.tenant.createTitle}
      description="The agency starts in Setting up, with its four addresses added. Nobody can sign in until you invite its first Owner and take it live."
      action={createTenant}
      submitLabel="Create tenant"
    >
      {(v) => <Fields v={v} />}
    </FormDialog>
  );
}
