"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, MenuItem, MenuTitle, SearchInput } from "@wizeworks/silicaui-react";
import { ChevronLeft, LayoutGrid } from "@tendline/ui/icons";
import type { SettingsGroup } from "@/lib/settings-nav";
import { useWords } from "../lang";
import { matches } from "@tendline/ui/matches";

/**
 * The menu beside a settings page (D-104). From 1024 px: "All settings", a
 * box that narrows the menu, then the pages under their groups. Below it, one
 * link back to the Settings home, which lists every page; a row of 22 tabs to
 * swipe through is gone. Only the pages the person may open.
 */
export function SettingsNav({ groups }: { groups: SettingsGroup[] }) {
  const { t } = useWords();
  const w = t.shared.settingsNav;
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const shown = groups
    .map((g) => ({ ...g, entries: g.entries.filter((e) => matches(q, [w.pages[e.slug].label, w.pages[e.slug].summary, w.find[e.slug] ?? "", w.groups[g.id]])) }))
    .filter((g) => g.entries.length > 0);
  return (
    <nav aria-label={w.title} className="min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:w-[220px] lg:shrink-0 lg:overflow-y-auto">
      <Link href="/settings" className="link link-hover inline-flex min-h-11 items-center gap-1.5 font-semibold lg:hidden">
        <ChevronLeft aria-hidden className="size-4" />
        {w.home.all}
      </Link>
      <div className="hidden flex-col gap-2 lg:flex">
        <Link href="/settings" className="link link-hover inline-flex min-h-9 items-center gap-2 px-3 text-sm font-semibold">
          <LayoutGrid aria-hidden className="size-4" />
          {w.home.all}
        </Link>
        <div className="px-1 pb-1">
          <SearchInput aria-label={w.home.find} placeholder={w.home.find} value={q} onValueChange={setQ} size="sm" className="w-full" />
        </div>
        {shown.length === 0 ? (
          <p role="status" className="px-3 text-sm text-secondary">{w.home.menuEmpty}</p>
        ) : (
          <Menu className="w-full p-0">
            {shown.map((group) => (
              <MenuGroup key={group.id} label={w.groups[group.id]}>
                {group.entries.map((e) => {
                  const href = `/settings/${e.slug}`;
                  const here = pathname === href || pathname.startsWith(`${href}/`);
                  return (
                    <MenuItem key={e.slug}>
                      <Link href={href} aria-current={here ? "page" : undefined}>{w.pages[e.slug].label}</Link>
                    </MenuItem>
                  );
                })}
              </MenuGroup>
            ))}
          </Menu>
        )}
      </div>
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
