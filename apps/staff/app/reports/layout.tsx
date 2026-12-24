import { PageHeader } from "@tendline/ui/page-header";
import { today } from "@/lib/format";
import { monthOptions } from "@/lib/reports";
import { reportsFor } from "@tendline/contracts";
import { SetUp } from "@/components/settings/set-up";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";
import { MonthlyReportMenu } from "./monthly-report-menu";
import { ReportsNav } from "./reports-nav";

/** DASH-01 to DASH-05: the reports as tabs, then the report at the full width of the page. */
export default async function ReportsLayout({ children }: { children: React.ReactNode }) {
  const [{ lang, t }, me] = await Promise.all([getWords(), currentUser()]);
  return (
    <div className="flex flex-col gap-page">
      <PageHeader
        title={t.office.reports.title}
        description={t.office.reports.lede}
        actions={
          <>
            <SetUp page="reports" />
            <MonthlyReportMenu months={monthOptions(today(), 6, lang)} />
          </>
        }
      />
      <ReportsNav reports={reportsFor(me?.roles ?? [])} />
      <div className="flex min-w-0 flex-col gap-page">{children}</div>
    </div>
  );
}
