"use client";

import Link from "next/link";
import { usePageAddress } from "@/components/page-behind";
import { Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import type { MyClientTab } from "@tendline/contracts";
import { useWords } from "@/components/lang";

/**
 * VISIT-23, D-131: the parts of one individual's page, under its header. Each
 * is a link, so the back button works. On a phone the five share the whole
 * width and stay under the bar as the page scrolls.
 */
export function PersonTabs({ id, tabs }: { id: string; tabs: readonly MyClientTab[] }) {
  const { t } = useWords();
  const { path } = usePageAddress();
  const base = `/individuals/${id}`;
  const href = (tab: MyClientTab) => (tab === "overview" ? base : `${base}/${tab}`);
  const current = tabs.find((tab) => path === href(tab)) ?? null;
  return (
    <div className="sticky top-14 z-10 -mx-4 border-b border-base-300 bg-base-100 md:-mx-8 md:px-4 lg:static lg:mx-0 lg:bg-transparent lg:px-0">
      <Tabs value={current}>
        <TabsList aria-label={t.clients.tabs} scrollable={false} className="flex w-full border-b-0">
          {tabs.map((tab) => (
            <TabsTab key={tab} value={tab} nativeButton={false} render={<Link href={href(tab)} />} className="inline-flex min-h-12 items-center justify-center whitespace-nowrap max-md:flex-auto max-md:px-1">
              {t.clients.tab[tab]}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
