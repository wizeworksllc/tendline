import type { Metadata } from "next";
import { Card, CardBody } from "@wizeworks/silicaui-react";
import type { SupervisionSettings } from "@tendline/contracts";
import { SettingsPage } from "@/components/settings/settings-page";
import { api } from "@/lib/api";
import { getWords } from "@/lib/lang";
import { tenths } from "@/lib/reports";
import { rights } from "@/lib/rights";
import { EditSupervisionTargetDialog } from "./dialogs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.supervision.label };
}

async function getTarget(): Promise<SupervisionSettings> {
  const res = await api("/settings/supervision");
  if (!res.ok) throw new Error(`GET /settings/supervision failed with ${res.status}`);
  return (await res.json()) as SupervisionSettings;
}

/** SUP-02 (D-71): the monthly supervision each person with the Consultant role needs. */
export default async function SupervisionSettingsPage() {
  const [target, { t }, can] = await Promise.all([getTarget(), getWords(), rights()]);
  const w = t.clinical.supervisionTarget;
  return (
    <SettingsPage title={t.shared.settingsNav.pages.supervision.label} description={w.lede}>
      <Card>
        <CardBody className="divide-y divide-base-300 py-1">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
            <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
              <span className="font-semibold">{w.share}</span>
              <span className="text-secondary">{w.shareText(tenths(target.percent))}</span>
            </span>
            {can.settings && <EditSupervisionTargetDialog target={target} />}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-4">
            <span className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
              <span className="font-semibold">{w.meetings}</span>
              <span className="text-secondary">{w.meetingsText(target.meetings)}</span>
            </span>
          </div>
        </CardBody>
      </Card>
    </SettingsPage>
  );
}
