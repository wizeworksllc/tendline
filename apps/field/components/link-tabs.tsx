"use client";

import Link from "next/link";
import { Badge, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";

export interface LinkTab {
  label: string;
  href: string;
  current: boolean;
  /** Left out when a count would mean nothing. */
  count?: number;
}

/** Tabs whose choice lives in the address, as on the staff lists. A phone gets a little less space around each, so three fit at 360 px; too many: the row scrolls sideways, never the page. */
export function LinkTabs({ label, tabs }: { label: string; tabs: LinkTab[] }) {
  return (
    <Tabs value={tabs.find((t) => t.current)?.href} className="min-w-0 max-w-full">
      <TabsList aria-label={label}>
        {tabs.map((t) => (
          <TabsTab key={t.href} value={t.href} nativeButton={false} render={<Link href={t.href} />} className="inline-flex items-center gap-1.5 max-sm:px-3">
            {t.label}
            {t.count !== undefined && (
              <Badge size="sm" variant="soft" color={t.current ? "primary" : undefined}>
                {t.count}
              </Badge>
            )}
          </TabsTab>
        ))}
      </TabsList>
    </Tabs>
  );
}
