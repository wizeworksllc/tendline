import { PageHeader } from "@tendline/ui/page-header";
import { getWords } from "@/lib/lang";
import { rights } from "@/lib/rights";
import { CentersTable } from "./centers-table";
import { listRegionalCenters } from "./data";
import { AddCenterDialog } from "./dialogs";

/** PLAT-07 Regional Centers: every center in a table, the open one's details below it (D-25, D-89). */
export default async function RegionalCentersLayout({ children }: { children: React.ReactNode }) {
  const [centers, { t }, can] = await Promise.all([listRegionalCenters(), getWords(), rights()]);
  const w = t.settings.centers;
  return (
    <div className="flex flex-col gap-6 [&_thead_th]:whitespace-nowrap">
      <PageHeader title={w.title} description={w.lede} actions={can.settings && <AddCenterDialog />} />
      {centers.length > 0 && <CentersTable centers={centers} />}
      {children}
    </div>
  );
}
