"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card, CardBody, Menu, MenuItem, MenuTitle, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import { REPORTS } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { useCenteredTab } from "@/components/centered-tab";

/** The list of reports: a card on the right from 1024 px, scrolling tabs above the report below it. */
export function ReportsNav() {
  const pathname = usePathname();
  const { t, terms } = useWords();
  const current = REPORTS.map((r) => `/reports/${r}`).find((href) => pathname === href || pathname.startsWith(`${href}/`));
  const strip = useCenteredTab<HTMLElement>(current);
  return (
    <nav ref={strip} aria-label={t.office.reports.title} className="min-w-0 lg:sticky lg:top-6 lg:w-64 lg:shrink-0">
      <Tabs value={current} className="lg:hidden">
        <TabsList aria-label={t.office.reports.title}>
          {REPORTS.map((r) => (
            <TabsTab key={r} value={`/reports/${r}`} nativeButton={false} render={<Link href={`/reports/${r}`} />}>
              {terms.report[r]}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
      <Card className="hidden lg:block">
        <CardBody className="p-3">
          <Menu className="w-full">
            <MenuTitle>{t.office.reports.title}</MenuTitle>
            {REPORTS.map((r) => (
              <MenuItem key={r}>
                <Link href={`/reports/${r}`} aria-current={`/reports/${r}` === current ? "page" : undefined}>{terms.report[r]}</Link>
              </MenuItem>
            ))}
          </Menu>
        </CardBody>
      </Card>
    </nav>
  );
}
