"use client";

import Link from "next/link";
import { useCenteredTab } from "./centered-tab";
import { Badge, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";

export interface StatusTab {
  label: string;
  /** A shorter label for a phone, so every tab fits without scrolling. */
  short?: string;
  href: string;
  /** Left out when a count would mean nothing, as on month tabs. */
  count?: number;
  current: boolean;
}

/**
 * Status tabs with counts above a list (Approvals mockup). Each tab is a link, so the status lives in the URL.
 * The tab is a flex row so the count keeps its gap from the label (the Silica tab is a block).
 * The tabs keep their full width; the filters share their row only when there is room, else take the row below.
 * Never wider than its parent, so a row of tabs inside another flex row scrolls instead of pushing the page sideways.
 */
export function StatusTabs({ label, tabs, children }: { label: string; tabs: StatusTab[]; children?: React.ReactNode }) {
  const current = tabs.find((t) => t.current)?.href;
  const box = useCenteredTab(current);
  return (
    <div ref={box} className="flex min-w-0 max-w-full flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <Tabs value={current} className="min-w-0 max-w-full flex-none">
        <TabsList aria-label={label}>
          {tabs.map((t) => (
            <TabsTab key={t.href} value={t.href} nativeButton={false} render={<Link href={t.href} />} className="inline-flex items-center gap-1.5">
              {t.short ? (
                <>
                  <span className="sm:hidden">{t.short}</span>
                  <span className="max-sm:hidden">{t.label}</span>
                </>
              ) : (
                t.label
              )}
              {t.count !== undefined && (
                <Badge size="sm" variant="soft" color={t.current ? "primary" : undefined}>
                  {t.count}
                </Badge>
              )}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
      {children && <div className="flex w-full flex-wrap gap-2.5 sm:ms-auto sm:w-auto">{children}</div>}
    </div>
  );
}
