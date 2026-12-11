import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar, Card, CardBody, Table } from "@wizeworks/silicaui-react";
import type { Branding } from "@tendline/contracts";
import { NAV_KEYS, navStrings, type NavKey } from "@tendline/i18n";
import { contrastRatio, TENDLINE_COLORS, TEXT_CONTRAST_MIN } from "@tendline/ui";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsPage } from "@/components/settings/settings-page";
import { StateLabel } from "@/components/state-label";
import { getBranding } from "@/lib/api";
import { initials } from "@tendline/ui";
import { words } from "@/lib/words";
import { getBrandingSettings } from "./data";

export const metadata: Metadata = { title: "Branding" };

const notSet = <Muted>Not set</Muted>;

/** A colour from the agency's theme, or the Tendline default it falls back to. */
function color(branding: Branding, token: keyof typeof TENDLINE_COLORS): { value: string; own: boolean } {
  const own = branding.theme.tokens?.[token];
  return own ? { value: own, own: true } : { value: TENDLINE_COLORS[token], own: false };
}

function Swatch({ name, value, own }: { name: string; value: string; own: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {/* The colour itself is the data here, so it is set inline. */}
      <span aria-hidden className="color-picker-swatch-trigger-chip size-10 shrink-0" style={{ backgroundColor: value }} />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{name}</span>
        <span className="text-secondary">
          <span className="font-mono">{value}</span>
          {own ? "" : ", Tendline default"}
        </span>
      </span>
    </div>
  );
}

function ContrastCheck({ primary, text }: { primary: string; text: string }) {
  const ratio = contrastRatio(primary, text);
  if (ratio === null) return <Muted>This color format can't be checked here. Tendline checks it by hand.</Muted>;
  const ok = ratio >= TEXT_CONTRAST_MIN;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StateLabel tone={ok ? "ok" : "error"} text={ok ? "Readable" : "Too faint"} />
      <span className="text-secondary">
        Button text on the primary color is {ratio}:1. It needs {TEXT_CONTRAST_MIN}:1 or more.
      </span>
    </span>
  );
}

/** TEN-03, TEN-04: how the apps, portal, emails and cards look for this agency. Set up by Tendline. */
export default async function BrandingPage() {
  const [branding, settings] = await Promise.all([getBranding(), getBrandingSettings()]);
  if (!branding) notFound();
  const primary = color(branding, "primary");
  const text = color(branding, "primary-content");
  const accent = color(branding, "accent");
  const changed = NAV_KEYS.filter((k): k is NavKey => Boolean(branding.terminology[k]));

  return (
    <SettingsPage
      title="Branding"
      description="How the apps, portal, emails and printed cards look for this agency. Tendline sets these up from the agency's files. Ask Tendline support to change them."
    >
      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="brand-name" className="flex flex-col gap-3">
          <h2 id="brand-name">Name and contact</h2>
          <Definitions
            rows={[
              ["Name people see", branding.displayName],
              ["Short name", branding.shortName ?? notSet],
              ["Support email", branding.supportEmail ?? notSet],
              ["Support phone", branding.supportPhone ?? notSet],
              ["Privacy page", branding.privacyUrl ? <a key="p" href={branding.privacyUrl} className="link link-primary">{branding.privacyUrl}</a> : notSet],
              ["Terms page", branding.termsUrl ? <a key="t" href={branding.termsUrl} className="link link-primary">{branding.termsUrl}</a> : notSet],
            ]}
          />
        </section>

        <section aria-labelledby="brand-logo" className="flex flex-col gap-3">
          <h2 id="brand-logo">Logo</h2>
          <Card>
            <CardBody className="flex-row items-center gap-4">
              {branding.logoLight ? (
                <img src={branding.logoLight} alt={`${branding.displayName} logo`} className="h-14 w-auto max-w-48 object-contain" />
              ) : (
                <Avatar size="lg" color="primary" aria-hidden>{initials(branding.shortName, branding.displayName)}</Avatar>
              )}
              <p className="text-secondary">
                {branding.logoLight
                  ? "On the apps, emails and printed cards."
                  : "No logo yet. The apps show the agency's initials until Tendline adds one."}
              </p>
            </CardBody>
          </Card>
        </section>

        <section aria-labelledby="brand-colors" className="flex flex-col gap-3">
          <h2 id="brand-colors">Colors</h2>
          <Card>
            <CardBody className="gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Swatch name="Primary" {...primary} />
                <Swatch name="Accent" {...accent} />
              </div>
              <ContrastCheck primary={primary.value} text={text.value} />
              <p className="text-secondary">Everything else uses Tendline's neutral grays, so screens stay readable.</p>
            </CardBody>
          </Card>
        </section>

        <section aria-labelledby="brand-words" className="flex flex-col gap-3">
          <h2 id="brand-words">Words</h2>
          {changed.length ? (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <th scope="col">Standard</th>
                    <th scope="col">This agency says</th>
                    <th scope="col">Spanish</th>
                  </tr>
                </thead>
                <tbody>
                  {changed.map((k) => (
                    <tr key={k}>
                      <th scope="row">{navStrings.en[k]}</th>
                      <td>{branding.terminology[k]!.en}</td>
                      <td>{branding.terminology[k]!.es}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <p className="text-secondary">
                  This agency uses the standard words. Tendline can change a word in the menus, for example "Clients" to
                  "Participants", in English and Spanish.
                </p>
              </CardBody>
            </Card>
          )}
        </section>
      </div>

      <section aria-labelledby="brand-domains" className="flex flex-col gap-3">
        <h2 id="brand-domains">Domains</h2>
        <Card>
          <Table wrapperClassName="@container">
            <thead>
              <tr>
                <th scope="col">Address</th>
                <th scope="col" className="hidden @xl:table-cell">Serves</th>
                <th scope="col" className="text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {settings.domains.length ? (
                settings.domains.map((d) => (
                  <tr key={d.host}>
                    <th scope="row" className="font-normal">
                      <span className="font-mono break-all">{d.host}</span>
                      <span className="block text-secondary @xl:hidden">{words.domainKind[d.kind]}</span>
                    </th>
                    <td className="hidden @xl:table-cell">{words.domainKind[d.kind]}</td>
                    <td className="text-right">
                      <StateLabel tone={d.verified ? "ok" : "warning"} text={d.verified ? "Verified" : "DNS change waiting"} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="text-secondary">No addresses yet. Tendline adds them with the agency's DNS.</td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>
      </section>
    </SettingsPage>
  );
}
