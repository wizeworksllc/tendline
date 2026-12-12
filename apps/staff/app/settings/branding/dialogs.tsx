"use client";

import { useState } from "react";
import { Button, Checkbox, ColorPicker, Label } from "@wizeworks/silicaui-react";
import type { Branding } from "@tendline/contracts";
import { navStrings, TERM_KEYS, TERM_MAX } from "@tendline/i18n";
import { FormDialog, TextField } from "@/components/form-dialog";
import { useWords } from "@/components/lang";
import { updateColors, updateContact, updateWords } from "./actions";

export function EditContactDialog({ branding }: { branding: Branding }) {
  const { t } = useWords();
  const w = t.settings.branding;
  return (
    <FormDialog trigger={<Button>{w.edit}</Button>} title={w.editContact} action={updateContact} submitLabel={w.save}>
      {(v) => (
        <>
          <TextField label={w.shortName} name="shortName" defaultValue={v?.shortName ?? branding.shortName} maxLength={30} hint={w.shortNameHint} />
          <TextField label={w.supportEmail} name="supportEmail" type="email" defaultValue={v?.supportEmail ?? branding.supportEmail} maxLength={200} hint={w.supportEmailHint} />
          <TextField label={w.supportPhone} name="supportPhone" type="tel" defaultValue={v?.supportPhone ?? branding.supportPhone} maxLength={40} />
          <TextField label={w.privacyPage} name="privacyUrl" defaultValue={v?.privacyUrl ?? branding.privacyUrl} maxLength={300} hint={w.pageHint} />
          <TextField label={w.termsPage} name="termsUrl" defaultValue={v?.termsUrl ?? branding.termsUrl} maxLength={300} hint={w.pageHint} />
        </>
      )}
    </FormDialog>
  );
}

/** A colour chosen with Silica's picker, sent as a plain form value. */
function ColorField({ label, name, initial, hint, disabled }: { label: string; name: string; initial: string; hint: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <div className="flex items-center">
        <ColorPicker variant="swatch" format="hex" value={value} onValueChange={(next) => setValue(next)} disabled={disabled} aria-label={label} />
      </div>
      <input type="hidden" name={name} value={value} />
      <p className="field-description">{hint}</p>
    </div>
  );
}

export function EditColorsDialog({ primary, accent, ownAccent }: { primary: string; accent: string; ownAccent: boolean }) {
  const { t } = useWords();
  const w = t.settings.branding;
  const [useDefault, setUseDefault] = useState(!ownAccent);
  return (
    <FormDialog trigger={<Button>{w.edit}</Button>} title={w.editColors} action={updateColors} submitLabel={w.save}>
      {(v) => (
        <>
          <ColorField label={w.primary} name="primary" initial={v?.primary ?? primary} hint={w.primaryHint} />
          <ColorField label={w.accent} name="accent" initial={v?.accent ?? accent} hint={w.accentHint} disabled={useDefault} />
          <Checkbox name="accentDefault" value="yes" checked={useDefault} onChange={(e) => setUseDefault(e.target.checked)}>
            {w.useDefaultAccent}
          </Checkbox>
        </>
      )}
    </FormDialog>
  );
}

export function EditWordsDialog({ terminology }: { terminology: Branding["terminology"] }) {
  const { t, lang } = useWords();
  const w = t.settings.branding;
  return (
    <FormDialog trigger={<Button>{w.edit}</Button>} title={w.editWords} description={w.wordsHint} action={updateWords} submitLabel={w.save} size="lg">
      {(v) => (
        <div className="flex flex-col gap-4">
          {TERM_KEYS.map((k) => (
            <fieldset key={k} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <legend className="mb-1 font-semibold">{navStrings[lang][k]}</legend>
              <TextField label={w.english} name={`${k}.en`} defaultValue={v?.[`${k}.en`] ?? terminology[k]?.en} maxLength={TERM_MAX} />
              <TextField label={w.spanish} name={`${k}.es`} defaultValue={v?.[`${k}.es`] ?? terminology[k]?.es} maxLength={TERM_MAX} />
            </fieldset>
          ))}
        </div>
      )}
    </FormDialog>
  );
}
