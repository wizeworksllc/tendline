"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import { REPORTS, type ReportName } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { useCenteredTab } from "@/components/centered-tab";

/**
 * The Reports home (D-106), then the list of reports, as tabs above the report at
 * every width, as on a client record. Each tab is a short name, so all eight fit on one row on a computer and
 * the report keeps the full width for its table. On a phone the row scrolls.
 */
export function ReportsNav({ reports }: { reports: readonly ReportName[] }) {
  const pathname = usePathname();
  const { t, terms } = useWords();
  const current = pathname === "/reports" ? "/reports" : REPORTS.map((r) => `/reports/${r}`).find((href) => pathname === href || pathname.startsWith(`${href}/`));
  const strip = useCenteredTab<HTMLElement>(current);
  return (
    <nav ref={strip} aria-label={t.office.reports.title} className="min-w-0">
      <Tabs value={current} className="min-w-0">
        <TabsList aria-label={t.office.reports.title}>
          <TabsTab value="/reports" nativeButton={false} render={<Link href="/reports" />} className="whitespace-nowrap">
            {t.office.reports.home.tab}
          </TabsTab>
          {reports.map((r) => (
            <TabsTab key={r} value={`/reports/${r}`} nativeButton={false} render={<Link href={`/reports/${r}`} title={terms.report[r]} />} className="whitespace-nowrap">
              {terms.reportShort[r]}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
    </nav>
  );
}
