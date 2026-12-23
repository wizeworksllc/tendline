import type { Metadata } from "next";
import type { ReportAlertSettings } from "@tendline/contracts";
import { LOCALES } from "@tendline/i18n";
import { Definitions, Muted } from "@/components/definitions";
import { SettingsSection } from "@/components/settings/section";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { EditAlertDaysDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages["report-deadlines"].label };
}

async function getAlerts(): Promise<ReportAlertSettings> {
  const res = await api("/settings/report-alerts");
  if (!res.ok) throw new Error(`GET /settings/report-alerts failed with ${res.status}`);
  return (await res.json()) as ReportAlertSettings;
}

/** RPT-03 (D-69): when the writer of a report and their supervisor hear that it is due. */
export default async function ReportDeadlinesSettingsPage() {
  const [alerts, { lang, t }, can] = await Promise.all([getAlerts(), getWords(), rights()]);
  const w = t.clinical.alerts;
  const list = new Intl.ListFormat(LOCALES[lang], { type: "conjunction" });
  return (
    <SettingsPage title={t.shared.settingsNav.pages["report-deadlines"].label} description={w.lede}>
      <SettingsSection id="reminders" title={w.reminders} actions={can.settings ? <EditAlertDaysDialog extra={alerts.extra} /> : undefined}>
        <Definitions
          rows={[
            [w.always, w.alwaysText],
            [w.extra, alerts.extra.length ? w.extraText(list.format(alerts.extra.map(w.days))) : <Muted key="n">{w.none}</Muted>],
          ]}
        />
      </SettingsSection>
    </SettingsPage>
  );
}
