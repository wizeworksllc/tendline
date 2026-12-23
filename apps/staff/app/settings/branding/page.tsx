import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, Table } from "@wizeworks/silicaui-react";
import { SIGN_IN_LOGO_HEIGHT, SIGN_IN_PHOTO_SLOT, type Branding, type SiteImage } from "@tendline/contracts";
import Link from "next/link";
import { navStrings, TERM_KEYS, type StaffWords } from "@tendline/i18n";
import { contrastRatio, TENDLINE_COLORS, TEXT_CONTRAST_MIN } from "@tendline/ui";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { getBranding } from "@/lib/api";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { getWords } from "@/lib/lang";
import { ImageSlot } from "../website/images";
import { EditColorsDialog, EditContactDialog, EditSignInDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.branding.label };
}

type Words = StaffWords["settings"]["branding"];

/** A colour from the agency's theme, or the Tendline default it falls back to. */
function color(branding: Branding, token: keyof typeof TENDLINE_COLORS): { value: string; own: boolean } {
  // Theme tokens are CSS variables: --color-primary.
  const own = branding.theme.tokens?.[`--color-${token}`];
  return own ? { value: own, own: true } : { value: TENDLINE_COLORS[token], own: false };
}

function Swatch({ name, value, own, w }: { name: string; value: string; own: boolean; w: Words }) {
  return (
    <div className="flex items-center gap-3">
      {/* The colour itself is the data here, so it is set inline. */}
      <span aria-hidden className="color-picker-swatch-trigger-chip size-10 shrink-0" style={{ backgroundColor: value }} />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{name}</span>
        <span className="text-secondary">
          <span className="font-mono">{value}</span>
          {own ? "" : w.tendlineDefault}
        </span>
      </span>
    </div>
  );
}

function ContrastCheck({ primary, text, w }: { primary: string; text: string; w: Words }) {
  const ratio = contrastRatio(primary, text);
  if (ratio === null) return <Muted>{w.unchecked}</Muted>;
  const ok = ratio >= TEXT_CONTRAST_MIN;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StateLabel tone={ok ? "ok" : "error"} text={ok ? w.readable : w.tooFaint} />
      <span className="text-secondary">{w.contrast(ratio, TEXT_CONTRAST_MIN)}</span>
    </span>
  );
}

/** TEN-03, TEN-04: how the apps, portal, emails and cards look for this agency. Set up by Tendline. */
export default async function BrandingPage() {
  const [branding, { lang, t }] = await Promise.all([getBranding(), getWords()]);
  if (!branding) notFound();
  const w = t.settings.branding;
  const notSet = <Muted>{t.settings.notSet}</Muted>;
  const primary = color(branding, "primary");
  const text = color(branding, "primary-content");
  const accent = color(branding, "accent");
  const changed = TERM_KEYS.filter((k) => Boolean(branding.terminology[k]));
  const { logoHeight, line, photo } = branding.signIn;
  // The sign-in photo as the image part shows any uploaded photo (photos are kept as WebP).
  const signInPhoto: SiteImage | null = photo && { slot: SIGN_IN_PHOTO_SLOT, src: photo.src, contentType: "image/webp", width: photo.width, height: photo.height, alt: photo.alt };

  return (
    <SettingsPage title={t.shared.settingsNav.pages.branding.label} description={w.lede}>
      {/* Two columns once the page itself is wide enough, whatever the window: the settings menu takes room beside it on a laptop. */}
      <div className="@container">
        <div className="grid grid-cols-1 gap-page @2xl:grid-cols-2">
          <SettingsSection id="brand-name" title={w.nameContact} actions={<EditContactDialog branding={branding} />}>
            <Definitions
              rows={[
                [
                  t.settings.general.nameSeen,
                  <span key="n" className="flex flex-col items-end gap-0.5 text-end">
                    <span>{branding.displayName}</span>
                    <Link href="/settings/general" className="link link-primary text-sm">{w.nameOnGeneral}</Link>
                  </span>,
                ],
                [w.shortName, branding.shortName ?? notSet],
                [w.supportEmail, branding.supportEmail ?? notSet],
                [w.supportPhone, branding.supportPhone ?? notSet],
                [w.privacyPage, branding.privacyUrl ? <a key="p" href={branding.privacyUrl} className="link link-primary">{branding.privacyUrl}</a> : notSet],
                [w.termsPage, branding.termsUrl ? <a key="t" href={branding.termsUrl} className="link link-primary">{branding.termsUrl}</a> : notSet],
              ]}
            />
          </SettingsSection>

          <SettingsSection id="brand-logo" title={w.logo}>
            <Card>
              <CardBody className="gap-4 @md:flex-row @md:items-center">
                {/* What the sign-in pages show above the form (WEB-08, D-60), drawn by the same part at the same height. */}
                <div className="flex min-w-0 shrink-0 justify-center rounded-box bg-base-200 p-4">
                  <AgencyLockup branding={branding} size="lg" height={branding.signIn.logoHeight ?? SIGN_IN_LOGO_HEIGHT.standard} />
                </div>
                <p className="flex flex-col gap-1 text-secondary">
                  <span>{branding.logoLight || branding.mark || branding.wordmarkLight ? w.logoUsed : w.noLogo}</span>
                  <Link href="/settings/website" className="link link-primary">{w.logoOnWebsite}</Link>
                </p>
              </CardBody>
            </Card>
          </SettingsSection>

          <SettingsSection id="brand-sign-in" title={w.signIn} lede={w.signInUsed} actions={<EditSignInDialog branding={branding} />} className="@2xl:col-span-2">
            <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
              <Definitions
                rows={[
                  [w.logoHeight, logoHeight ? w.logoHeightValue(logoHeight) : <Muted key="h">{w.logoHeightStandard}</Muted>],
                  [
                    w.signInLine,
                    line ? (
                      <span key="l" className="flex flex-col items-end gap-0.5 text-end">
                        <span lang="en">{line.en}</span>
                        <span lang="es" className="text-secondary">{line.es}</span>
                      </span>
                    ) : (
                      <Muted key="l">{w.noSignInLine}</Muted>
                    ),
                  ],
                ]}
              />
              <ImageSlot slot={SIGN_IN_PHOTO_SLOT} image={signInPhoto} agencyName={branding.displayName} />
            </div>
          </SettingsSection>

          <SettingsSection id="brand-colors" title={w.colors} actions={<EditColorsDialog primary={primary.value} accent={accent.value} ownAccent={accent.own} />}>
            <Card>
              <CardBody className="gap-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Swatch name={w.primary} {...primary} w={w} />
                  <Swatch name={w.accent} {...accent} w={w} />
                </div>
                <ContrastCheck primary={primary.value} text={text.value} w={w} />
                <p className="text-secondary">{w.neutrals}</p>
              </CardBody>
            </Card>
          </SettingsSection>

          <SettingsSection id="brand-words" title={w.words} actions={<Link href="/settings/branding/words" className="btn btn-sm max-sm:min-h-11" aria-label={w.editWords}>{w.edit}</Link>}>
            {changed.length ? (
              <Card>
                <Table size="sm">
                  <thead>
                    <tr>
                      <th scope="col">{w.standard}</th>
                      <th scope="col">{w.agencySays}</th>
                      <th scope="col">{w.spanish}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changed.map((k) => (
                      <tr key={k}>
                        <th scope="row">{navStrings[lang][k]}</th>
                        <td>{branding.terminology[k]!.en}</td>
                        <td lang="es">{branding.terminology[k]!.es}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            ) : (
              <Card>
                <CardBody>
                  <p className="text-secondary">{w.standardWords}</p>
                </CardBody>
              </Card>
            )}
          </SettingsSection>
        </div>
      </div>
    </SettingsPage>
  );
}
