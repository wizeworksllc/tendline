"use client";

import type { ElementType } from "react";
import { Badge, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import { useCenteredTab } from "./centered-tab";

export { useCenteredTab } from "./centered-tab";

export interface RecordTab {
  key: string;
  label: string;
  /** Its own address. The first tab's is the record's. */
  href: string;
  /** How many rows it holds. 0 and left out show no number. */
  count?: number | undefined;
}

/**
 * D-161: the tabs of a record that has lists of its own (an individual, a Regional Center, a community partner, a staff
 * member), the same in every app. Each is a link, so it can be bookmarked and Back works. On a phone the row scrolls
 * sideways and keeps the open tab in view. path: the page's own address; a page under the record that is no tab selects none.
 */
export function RecordTabs({ label, tabs, path, link: LinkAs = "a" }: { label: string; tabs: RecordTab[]; path: string; link?: ElementType }) {
  const [first, ...rest] = tabs;
  const on = rest.find((t) => path === t.href || path.startsWith(`${t.href}/`)) ?? (first && path === first.href ? first : undefined);
  const box = useCenteredTab(on?.key);
  return (
    <div ref={box} className="min-w-0">
      <Tabs value={on?.key ?? null} className="min-w-0">
        <TabsList aria-label={label}>
          {tabs.map((t) => (
            <TabsTab key={t.key} value={t.key} nativeButton={false} render={<LinkAs href={t.href} />} className="gap-1.5 whitespace-nowrap">
              {t.label}
              {!!t.count && (
                <Badge size="sm" variant="soft" {...(t.key === on?.key ? { color: "primary" as const } : {})} className="ms-0.5">
                  {t.count}
                </Badge>
              )}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
