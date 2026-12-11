import { SettingsPage } from "@/components/settings/settings-page";
import { CentersTable } from "./centers-table";
import { listRegionalCenters } from "./data";
import { AddCenterDialog } from "./dialogs";

/** PLAT-07 Regional Centers: every center in a table, the open one's details below it (D-25). */
export default async function RegionalCentersLayout({ children }: { children: React.ReactNode }) {
  const centers = await listRegionalCenters();
  return (
    <SettingsPage
      title="Regional Centers"
      description="The Regional Centers this agency is vendored with, the services and rates on each vendor number, and whether its billing worksheet is ready."
      actions={<AddCenterDialog />}
    >
      {centers.length > 0 && <CentersTable centers={centers} />}
      {children}
    </SettingsPage>
  );
}
