"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, MenuItem, MenuTitle, Tabs, TabsList, TabsTab } from "@wizeworks/silicaui-react";
import type { SettingsGroup } from "@/lib/settings-nav";
import { useWords } from "../lang";
import { useCenteredTab } from "../centered-tab";

/** The settings sub-menu: a menu column from 1024 px, scrolling tabs below it. Only the pages the person may open. */
export function SettingsNav({ groups }: { groups: SettingsGroup[] }) {
  const { t } = useWords();
  const w = t.shared.settingsNav;
  const pathname = usePathname();
  const entries = groups.flatMap((g) => g.entries.map((e) => ({ ...e, href: `/settings/${e.slug}` })));
  const current = entries.find((e) => pathname === e.href || pathname.startsWith(`${e.href}/`))?.href;
  const strip = useCenteredTab(current);
  return (
    <nav aria-label={w.title} className="min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:w-[200px] lg:shrink-0 lg:overflow-y-auto">
      <div ref={strip} className="lg:hidden">
      <Tabs value={current}>
        <TabsList aria-label={w.title}>
          {entries.map((e) => (
            <TabsTab key={e.href} value={e.href} nativeButton={false} render={<Link href={e.href} />}>
              {w.pages[e.slug].label}
            </TabsTab>
          ))}
        </TabsList>
      </Tabs>
      </div>
      <Menu className="hidden w-full p-0 lg:flex">
        {groups.map((group) => (
          <MenuGroup key={group.id} label={w.groups[group.id]}>
            {group.entries.map((e) => {
              const href = `/settings/${e.slug}`;
              return (
                <MenuItem key={e.slug}>
                  <Link href={href} aria-current={href === current ? "page" : undefined}>{w.pages[e.slug].label}</Link>
                </MenuItem>
              );
            })}
          </MenuGroup>
        ))}
      </Menu>
    </nav>
  );
}

function MenuGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      {/* A group label, like the main sidebar's, with room above it so it starts its group. */}
      <MenuTitle className="mt-3 first:mt-0">{label}</MenuTitle>
      {children}
    </>
  );
}
