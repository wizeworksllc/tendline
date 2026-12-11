import type { Metadata } from "next";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import { Definitions, Muted } from "@/components/definitions";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsPage } from "@/components/settings/settings-page";
import { getBranding } from "@/lib/api";
import { words } from "@/lib/words";
import { getVerification } from "../visit-verification/data";
import { setBcbaPublish } from "./actions";
import { getGeneral } from "./data";
import { EditProfileDialog } from "./dialogs";

export const metadata: Metadata = { title: "General" };

/** "Pacific Time (Los Angeles)" for America/Los_Angeles. */
function zoneText(zone: string): string {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longGeneric" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;
  const city = zone.split("/").pop()?.replaceAll("_", " ");
  return name && city ? `${name} (${city})` : zone;
}

/** A value with the line that says where it is used. */
const Used = ({ value, where }: { value: React.ReactNode; where: string }) => (
  <span className="flex flex-col items-end gap-0.5 text-end">
    <span>{value}</span>
    <span className="text-sm text-secondary">{where}</span>
  </span>
);

const notSet = <Muted>Not set</Muted>;

/** PLAT-07: who the agency is, as invoices, emails and the referral form show it. */
export default async function GeneralPage() {
  const [general, branding, { rules }] = await Promise.all([getGeneral(), getBranding(), getVerification()]);
  const { profile } = general;

  return (
    <SettingsPage title="General" description="Agency details used on invoices, emails and the referral form.">
      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="agency-details" className="flex flex-col gap-3">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 id="agency-details">Agency details</h2>
            <EditProfileDialog profile={profile} />
          </div>
          <Definitions
            rows={[
              ["Legal name", <Used key="l" value={profile.legalName ?? notSet} where="On invoices" />],
              ["Main phone", profile.mainPhone ?? notSet],
              ["Mailing address", <Used key="m" value={profile.mailingAddress ?? notSet} where="At the foot of every email" />],
              ["Referral email", <Used key="r" value={profile.referralEmail ?? notSet} where="Where referral notices go" />],
            ]}
          />
        </section>

        <section aria-labelledby="agency-setup" className="flex flex-col gap-3">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 id="agency-setup">Set by Tendline</h2>
          </div>
          <Definitions
            rows={[
              ["Name people see", branding?.displayName ?? notSet],
              ["Crisis line", <Used key="c" value={branding?.crisisLineNumber ?? notSet} where="Printed on every H.E.L.P. card" />],
              ["Time zone", zoneText(general.timeZone)],
              ["Default language", branding ? words.language[branding.defaultLanguage] : notSet],
            ]}
          />
          <p className="text-secondary">
            These were set when Tendline set up the agency. Ask Tendline support to change them.
          </p>
        </section>
      </div>

      <section aria-labelledby="news-library" className="flex flex-col gap-3">
        <div className="flex min-h-10 items-center">
          <h2 id="news-library">News and library</h2>
        </div>
        <Card>
          <CardBody>
            <RuleSwitch
              label="BCBAs can publish"
              description="On, a BCBA can write, publish and take down announcements and library articles, like Owner and Operations. Off, BCBAs only read them."
              on={rules.contentBcbaPublish}
              action={setBcbaPublish}
            />
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
