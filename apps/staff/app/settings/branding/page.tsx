import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, Heading, Table } from "@wizeworks/silicaui-react";
import { SIGN_IN_LOGO_HEIGHT, SIGN_IN_PHOTO_SLOT, type Branding, type SiteImage } from "@tendline/contracts";
import Link from "next/link";
import { navStrings, TERM_KEYS, type StaffWords } from "@tendline/i18n";
import { contrastRatio, TENDLINE_COLORS, TEXT_CONTRAST_MIN } from "@tendline/ui";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { getBranding } from "@/lib/api";
import { AgencyLockup } from "@tendline/ui/agency-mark";
import { getWords } from "@/lib/lang";
import { getBrandingSettings } from "./data";
import { ImageSlot } from "../website/images";
import { EditColorsDialog, EditContactDialog, EditSignInDialog, EditWordsDialog } from "./dialogs";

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
  const [branding, settings, { lang, t, terms }] = await Promise.all([getBranding(), getBrandingSettings(), getWords()]);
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
        <div className="grid grid-cols-1 gap-6 @2xl:grid-cols-2">
          <section aria-labelledby="brand-name" className="flex flex-col gap-3">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <Heading level={2} size={5} id="brand-name">{w.nameContact}</Heading>
              <EditContactDialog branding={branding} />
            </div>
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
          </section>

          <section aria-labelledby="brand-logo" className="flex flex-col gap-3">
            <Heading level={2} size={5} id="brand-logo">{w.logo}</Heading>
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
          </section>

          <section aria-labelledby="brand-sign-in" className="flex flex-col gap-3 @2xl:col-span-2">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <Heading level={2} size={5} id="brand-sign-in">{w.signIn}</Heading>
              <EditSignInDialog branding={branding} />
            </div>
            <p className="text-secondary">{w.signInUsed}</p>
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
          </section>

          <section aria-labelledby="brand-colors" className="flex flex-col gap-3">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <Heading level={2} size={5} id="brand-colors">{w.colors}</Heading>
              <EditColorsDialog primary={primary.value} accent={accent.value} ownAccent={accent.own} />
            </div>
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
          </section>

          <section aria-labelledby="brand-words" className="flex flex-col gap-3">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <Heading level={2} size={5} id="brand-words">{w.words}</Heading>
              <EditWordsDialog terminology={branding.terminology} />
            </div>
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
          </section>
        </div>
      </div>

      <section aria-labelledby="brand-domains" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="brand-domains">{w.domains}</Heading>
        <Card>
          <Table size="sm" wrapperClassName="@container">
            <thead>
              <tr>
                <th scope="col">{w.address}</th>
                <th scope="col" className="hidden @xl:table-cell">{w.serves}</th>
                <th scope="col" className="text-right">{t.settings.status}</th>
              </tr>
            </thead>
            <tbody>
              {settings.domains.length ? (
                settings.domains.map((d) => (
                  <tr key={d.host}>
                    <th scope="row" className="font-normal">
                      <span className="font-mono break-all">{d.host}</span>
                      <span className="block text-secondary @xl:hidden">{terms.domainKind[d.kind]}</span>
                    </th>
                    <td className="hidden @xl:table-cell">{terms.domainKind[d.kind]}</td>
                    <td className="text-right">
                      <StateLabel tone={d.verified ? "ok" : "warning"} text={d.verified ? w.verified : w.dnsWaiting} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="text-secondary">{w.noDomains}</td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>
      </section>
    </SettingsPage>
  );
}
