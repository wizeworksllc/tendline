import type { Metadata } from "next";
import type { SupervisionSettings } from "@tendline/contracts";
import { Definitions } from "@/components/definitions";
import { SettingsSection, Used } from "@/components/settings/section";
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
      <SettingsSection id="target" title={w.target} actions={can.settings ? <EditSupervisionTargetDialog target={target} /> : undefined}>
        <Definitions
          rows={[
            [w.share, <Used key="s" value={`${tenths(target.percent)}%`} where={w.shareWhere} />],
            [w.meetings, w.meetingsText(target.meetings)],
          ]}
        />
      </SettingsSection>
    </SettingsPage>
  );
}
