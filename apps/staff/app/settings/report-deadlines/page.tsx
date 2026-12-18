import type { Metadata } from "next";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { ReportAlertSettings } from "@tendline/contracts";
import { LOCALES } from "@tendline/i18n";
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
      <Card>
        <CardBody className="divide-y divide-base-300 py-1">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
            <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
              <span className="font-semibold">{w.always}</span>
              <span className="text-secondary">{w.alwaysText}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
            <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
              <span className="font-semibold">{w.extra}</span>
              <span className="text-secondary">{alerts.extra.length ? w.extraText(list.format(alerts.extra.map(w.days))) : w.none}</span>
            </span>
            {can.settings && <EditAlertDaysDialog extra={alerts.extra} />}
          </div>
        </CardBody>
      </Card>
    </SettingsPage>
  );
}
