"use client";

import Link from "next/link";
import { RecordTabs, type RecordTab } from "@tendline/ui/record-tabs";
import { usePageAddress } from "@/components/page-behind";

/**
 * VISIT-23, D-161: a record's tabs (`@tendline/ui/record-tabs`) with this app's link and the page's own address, also
 * while a panel is open over it. Under 1024 px they stay under the bar as the page scrolls.
 */
export function PageTabs({ label, tabs }: { label: string; tabs: RecordTab[] }) {
  return (
    <div className="sticky top-14 z-10 -mx-4 bg-base-100 px-4 md:-mx-8 md:px-8 lg:static lg:mx-0 lg:bg-transparent lg:px-0">
      <RecordTabs label={label} tabs={tabs} path={usePageAddress().path} link={Link} />
    </div>
  );
}
