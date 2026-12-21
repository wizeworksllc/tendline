import type { Metadata } from "next";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { AGENCY_TIME_ZONES } from "@tendline/contracts";
import { LOCALES, type Lang, staffFormat } from "@tendline/i18n";
import { Definitions, Muted } from "@/components/definitions";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { getBranding } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { getVerification } from "../visit-verification/data";
import { setBcbaBuild, setBcbaPublish } from "./actions";
import { getGeneral } from "./data";
import { EditProfileDialog, EditSetupDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.general.label };
}

/** "Pacific Time (Los Angeles)" for America/Los_Angeles, in the reader's language. */
function zoneText(zone: string, lang: Lang): string {
  const name = new Intl.DateTimeFormat(LOCALES[lang], { timeZone: zone, timeZoneName: "longGeneric" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;
  const city = zone.split("/").pop()?.replaceAll("_", " ");
  return name && city ? staffFormat(lang).label(`${name} (${city})`) : zone;
}

/** A value with the line that says where it is used. */
const Used = ({ value, where }: { value: React.ReactNode; where: string }) => (
  <span className="flex flex-col items-end gap-0.5 text-end">
    <span>{value}</span>
    <span className="text-sm text-secondary">{where}</span>
  </span>
);

/** PLAT-07: who the agency is, as invoices, emails and the referral form show it. */
export default async function GeneralPage() {
  const [general, branding, { rules }, { lang, t, terms }] = await Promise.all([getGeneral(), getBranding(), getVerification(), getWords()]);
  const { profile } = general;
  const w = t.settings.general;
  const notSet = <Muted>{t.settings.notSet}</Muted>;

  return (
    <SettingsPage title={t.shared.settingsNav.pages.general.label} description={w.lede}>
      {/* Two columns once the page itself is wide enough, whatever the window: the settings menu takes room beside it on a laptop. */}
      <div className="@container">
        <div className="grid grid-cols-1 gap-6 @2xl:grid-cols-2">
          <section aria-labelledby="agency-details" className="flex flex-col gap-3">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <Heading level={2} size={5} id="agency-details">{w.details}</Heading>
              <EditProfileDialog profile={profile} />
            </div>
            <Definitions
              rows={[
                [w.legalName, <Used key="l" value={profile.legalName ?? notSet} where={w.onInvoices} />],
                [w.mainPhone, profile.mainPhone ?? notSet],
                [w.mailingAddress, <Used key="m" value={profile.mailingAddress ?? notSet} where={w.emailFoot} />],
                [w.referralEmail, <Used key="r" value={profile.referralEmail ?? notSet} where={w.referralNotices} />],
              ]}
            />
          </section>

          <section aria-labelledby="agency-setup" className="flex flex-col gap-3">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <Heading level={2} size={5} id="agency-setup">{w.setup}</Heading>
              {branding && (
                <EditSetupDialog
                  setup={{ displayName: branding.displayName, crisisLine: branding.crisisLineNumber, timeZone: general.timeZone, defaultLanguage: branding.defaultLanguage }}
                  zones={Object.fromEntries(AGENCY_TIME_ZONES.map((z) => [z, zoneText(z, lang)]))}
                  languages={{ en: terms.language.en, es: terms.language.es }}
                />
              )}
            </div>
            <Definitions
              rows={[
                [w.nameSeen, branding?.displayName ?? notSet],
                [w.crisisLine, <Used key="c" value={branding?.crisisLineNumber ?? notSet} where={w.onCards} />],
                [w.timeZone, zoneText(general.timeZone, lang)],
                [w.defaultLanguage, branding ? terms.language[branding.defaultLanguage] : notSet],
              ]}
            />
            <p className="text-secondary">{w.setupNote}</p>
          </section>
        </div>
      </div>

      <section aria-labelledby="news-library" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center">
          <Heading level={2} size={5} id="news-library">{w.news}</Heading>
        </div>
        <Card>
          <CardBody>
            <RuleSwitch label={w.bcbaPublish} description={w.bcbaPublishText} on={rules.contentBcbaPublish} action={setBcbaPublish} />
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="training" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center">
          <Heading level={2} size={5} id="training">{w.training}</Heading>
        </div>
        <Card>
          <CardBody>
            <RuleSwitch label={w.bcbaBuild} description={w.bcbaBuildText} on={rules.trainingBcbaBuild} action={setBcbaBuild} />
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
