import type { Metadata } from "next";
import Link from "next/link";
import { RuleSwitch } from "@/components/settings/rule-switch";
import { SettingsSection, SwitchCard } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { getMileage } from "../mileage/data";
import { setDriveTimes, setPayMiles } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["consultant-app"].label };
}

/** PLAT-07, D-175: what the agency switches on and off in the consultant app. */
export default async function ConsultantAppSettingsPage() {
  const [{ rules }, { t }] = await Promise.all([getMileage(), getWords()]);
  const w = t.settings.consultantApp;

  return (
    <SettingsPage title={t.shared.settingsNav.pages["consultant-app"].label} description={w.lede}>
      <SettingsSection id="drive-times" title={w.drive}>
        <SwitchCard>
          <RuleSwitch label={w.driveTimes} description={w.driveTimesText} on={rules.driveTimes} action={setDriveTimes} />
        </SwitchCard>
      </SettingsSection>

      <SettingsSection id="miles" title={w.miles}>
        <SwitchCard>
          <RuleSwitch label={w.payMiles} description={w.payMilesText} on={rules.payMiles} action={setPayMiles} />
        </SwitchCard>
        {rules.payMiles && (
          <p>
            <Link href="/settings/mileage" className="link link-primary">{w.rates}</Link>
          </p>
        )}
      </SettingsSection>
    </SettingsPage>
  );
}
