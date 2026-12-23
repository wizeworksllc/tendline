"use client";

import { useState } from "react";
import { Button, Checkbox, ColorPicker, Field, FieldControl, FieldDescription, FieldLabel, Label } from "@wizeworks/silicaui-react";
import { SIGN_IN_LINE_MAX, SIGN_IN_LOGO_HEIGHT, type Branding } from "@tendline/contracts";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { navStrings, TERM_KEYS, TERM_MAX } from "@tendline/i18n";
import { FormDialog, TextField } from "@/components/form-dialog";
import { PageForm } from "@/components/form-page";
import { useWords } from "@/components/lang";
import { FieldPair, FormSection } from "@/components/record-parts";
import { updateColors, updateContact, updateSignIn, updateWords } from "./actions";

export function EditContactDialog({ branding }: { branding: Branding }) {
  const { t } = useWords();
  const w = t.settings.branding;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.edit}</Button>} title={w.editContact} action={updateContact} submitLabel={w.saveContact}>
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

/** PLAT-01 (D-60): the logo's height on the sign-in pages, with the logo drawn at that height as it is typed. */
function LogoHeightField({ branding, initial }: { branding: Branding; initial: string }) {
  const { t } = useWords();
  const w = t.settings.branding;
  const [value, setValue] = useState(initial);
  const { min, max } = SIGN_IN_LOGO_HEIGHT;
  const n = Number(value);
  const height = value.trim() && Number.isInteger(n) && n >= min && n <= max ? n : SIGN_IN_LOGO_HEIGHT.standard;
  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel>{w.logoHeight}</FieldLabel>
        <FieldControl name="logoHeight" type="number" inputMode="numeric" min={min} max={max} step={1} value={value} onChange={(e) => setValue(e.target.value)} className="max-w-32" />
        <FieldDescription>{w.logoHeightHint(min, max)}</FieldDescription>
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{w.preview}</span>
        <div className="flex min-h-32 items-center justify-center overflow-hidden rounded-box bg-base-200 p-4">
          <AgencyLockup branding={branding} size="lg" height={height} />
        </div>
      </div>
    </div>
  );
}

export function EditSignInDialog({ branding }: { branding: Branding }) {
  const { t } = useWords();
  const w = t.settings.branding;
  const { logoHeight, line } = branding.signIn;
  return (
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.edit}</Button>} title={w.editSignIn} action={updateSignIn} submitLabel={w.saveSignIn} size="lg">
      {(v) => (
        <>
          <LogoHeightField branding={branding} initial={v?.logoHeight ?? (logoHeight ? String(logoHeight) : "")} />
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-semibold">{w.signInLine}</legend>
            <p className="field-description">{w.signInLineHint(SIGN_IN_LINE_MAX)}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label={w.english} name="lineEn" defaultValue={v?.lineEn ?? line?.en} maxLength={SIGN_IN_LINE_MAX} />
              <TextField label={w.spanish} name="lineEs" defaultValue={v?.lineEs ?? line?.es} maxLength={SIGN_IN_LINE_MAX} />
            </div>
          </fieldset>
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
    <FormDialog trigger={<Button size="sm" className="max-sm:min-h-11">{w.edit}</Button>} title={w.editColors} action={updateColors} submitLabel={w.saveColors}>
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

/** TEN-04 (D-131, form pages): the agency's own name for each page, in both languages. A section a page. */
export function WordsForm({ terminology }: { terminology: Branding["terminology"] }) {
  const { t, lang } = useWords();
  const w = t.settings.branding;
  const back = "/settings/branding#brand-words";
  return (
    <PageForm action={updateWords} submitLabel={w.saveWords} cancelHref={back} done={back}>
      {(v) => (
        <>
          {TERM_KEYS.map((k) => (
            <FormSection key={k} id={`words-${k}`} title={navStrings[lang][k]}>
              <FieldPair>
                <TextField label={w.english} name={`${k}.en`} defaultValue={v?.[`${k}.en`] ?? terminology[k]?.en} maxLength={TERM_MAX} />
                <TextField label={w.spanish} name={`${k}.es`} defaultValue={v?.[`${k}.es`] ?? terminology[k]?.es} maxLength={TERM_MAX} />
              </FieldPair>
            </FormSection>
          ))}
        </>
      )}
    </PageForm>
  );
}
