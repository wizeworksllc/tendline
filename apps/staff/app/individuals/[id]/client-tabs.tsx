"use client";

import Link from "next/link";
import { usePageAddress } from "@/components/page-behind";
import { Badge, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import type { ClientDetail, ClientTab } from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { useCenteredTab } from "@/components/centered-tab";

const COUNTED: Partial<Record<ClientTab, keyof ClientDetail["counts"]>> = { visits: "visits", plans: "plans", documents: "documents", "crisis-calls": "crisisCalls" };

/** The record's tabs the reader may open. Each is a link, so a tab can be bookmarked and the back button works. */
export function ClientTabs({ id, counts, tabs }: { id: string; counts: ClientDetail["counts"]; tabs: readonly ClientTab[] }) {
  const { t, terms } = useWords();
  const { path } = usePageAddress();
  const base = `/individuals/${id}`;
  const href = (tab: ClientTab) => (tab === "overview" ? base : `${base}/${tab}`);
  // A page under the record that is not a tab (the Card) selects no tab: Overview is selected only on its own page.
  const current = tabs.find((tab) => tab !== "overview" && path.startsWith(href(tab))) ?? (path === base ? "overview" : null);
  const box = useCenteredTab(current ?? undefined);
  return (
    // On a phone the tab list scrolls sideways with its own arrows instead of wrapping.
    <div ref={box} className="min-w-0">
    <Tabs value={current} className="min-w-0">
        <TabsList aria-label={t.clients.record.tabs}>
          {tabs.map((tab) => {
            const n = COUNTED[tab] ? counts[COUNTED[tab]] : undefined;
            return (
              <TabsTab key={tab} value={tab} nativeButton={false} render={<Link href={href(tab)} />} className="gap-1.5 whitespace-nowrap">
                {terms.clientTab[tab]}
                {n !== undefined && n > 0 && (
                  <Badge size="sm" variant="soft" color={tab === current ? "primary" : undefined} className="ms-0.5">
                    {n}
                  </Badge>
                )}
              </TabsTab>
            );
          })}
        </TabsList>
    </Tabs>
    </div>
  );
}
