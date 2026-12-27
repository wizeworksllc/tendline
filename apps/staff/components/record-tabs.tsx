"use client";

import Link from "next/link";
import { RecordTabs as Tabs, type RecordTab } from "@tendline/ui/record-tabs";
import { usePageAddress } from "./page-behind";

/** D-161: a record's tabs (`@tendline/ui/record-tabs`) with this app's link and the page's own address, also while a panel is open over it. */
export function RecordTabs({ label, tabs }: { label: string; tabs: RecordTab[] }) {
  return <Tabs label={label} tabs={tabs} path={usePageAddress().path} link={Link} />;
}
