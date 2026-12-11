"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import type { ClientDetail, ClientTab } from "@tendline/contracts";
import { words } from "@/lib/words";

const COUNTED: Partial<Record<ClientTab, keyof ClientDetail["counts"]>> = { visits: "visits", plans: "plans", "crisis-calls": "crisisCalls" };

/** The record's tabs the reader may open. Each is a link, so a tab can be bookmarked and the back button works. */
export function ClientTabs({ id, counts, tabs }: { id: string; counts: ClientDetail["counts"]; tabs: readonly ClientTab[] }) {
  const path = usePathname();
  const base = `/clients/${id}`;
  const href = (t: ClientTab) => (t === "overview" ? base : `${base}/${t}`);
  const current = tabs.find((t) => t !== "overview" && path.startsWith(href(t))) ?? "overview";
  const box = useRef<HTMLDivElement>(null);
  // On a phone the current tab may sit past the edge: bring it into view, sideways only.
  useEffect(() => {
    box.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
  }, [current]);
  return (
    // On a phone the tab list scrolls sideways with its own arrows instead of wrapping.
    <div ref={box} className="min-w-0">
    <Tabs value={current} className="min-w-0">
        <TabsList aria-label="Parts of the record">
          {tabs.map((t) => {
            const n = COUNTED[t] ? counts[COUNTED[t]] : undefined;
            return (
              <TabsTab key={t} value={t} nativeButton={false} render={<Link href={href(t)} />} className="gap-1.5 whitespace-nowrap">
                {words.clientTab[t]}
                {n !== undefined && n > 0 && (
                  <Badge size="sm" variant="soft" color={t === current ? "primary" : undefined} className="ms-0.5">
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
