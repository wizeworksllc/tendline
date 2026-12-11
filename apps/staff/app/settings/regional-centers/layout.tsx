import { SettingsPage } from "@/components/settings/settings-page";
import { getWords } from "@/lib/lang";
import { CentersTable } from "./centers-table";
import { listRegionalCenters } from "./data";
import { AddCenterDialog } from "./dialogs";

/** PLAT-07 Regional Centers: every center in a table, the open one's details below it (D-25). */
export default async function RegionalCentersLayout({ children }: { children: React.ReactNode }) {
  const [centers, { t }] = await Promise.all([listRegionalCenters(), getWords()]);
  return (
    <SettingsPage
      title={t.shared.settingsNav.pages["regional-centers"].label}
      description={t.settings.centers.lede}
      actions={<AddCenterDialog />}
    >
      {centers.length > 0 && <CentersTable centers={centers} />}
      {children}
    </SettingsPage>
  );
}
