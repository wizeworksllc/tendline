import { PageHeader } from "@/components/page-header";
import { today } from "@/lib/format";
import { monthOptions } from "@/lib/reports";
import { MonthlyReportMenu } from "./monthly-report-menu";
import { ReportsNav } from "./reports-nav";

/** DASH-01 to DASH-05: the report beside the list of reports (Reports mockup). Below 1024 px the list becomes tabs on top. */
export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reports"
        description="Every number opens the visits, referrals or people behind it."
        actions={<MonthlyReportMenu months={monthOptions(today(), 6)} />}
      />
      <div className="flex flex-col gap-5 lg:flex-row-reverse lg:items-start lg:gap-6">
        <ReportsNav />
        <div className="flex min-w-0 flex-1 flex-col gap-5">{children}</div>
      </div>
    </div>
  );
}
