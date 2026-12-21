"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";

/** D-104: the tabs between the pages about the person. Four at most, so they fit at every width. */
export function YouNav({ label, pages }: { label: string; pages: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const current = pages.find((p) => pathname === p.href || pathname.startsWith(`${p.href}/`))?.href;
  return (
    <Tabs value={current}>
      <TabsList aria-label={label}>
        {pages.map((p) => (
          <TabsTab key={p.href} value={p.href} nativeButton={false} render={<Link href={p.href} />}>
            {p.label}
          </TabsTab>
        ))}
      </TabsList>
    </Tabs>
  );
}
