"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dock, DockLabel } from "@wizeworks/silicaui-react";
import { Building2, House, Route, ShieldCheck, Smartphone, type LucideIcon } from "@tendline/ui/icons";
import { navPages } from "@/lib/pages";

const ICON: Record<string, LucideIcon> = { "/": House, "/how-it-works": Route, "/for-agencies": Building2, "/security": ShieldCheck, "/apps": Smartphone };

/** Phones and tablets (under 1024 px): the site's pages in a dock at the bottom, never a menu button (NAV-11). */
export function SiteDock() {
  const path = usePathname();
  return (
    <Dock data-app-dock aria-label="Site" className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300 lg:hidden">
      {navPages.map((p) => {
        const Icon = ICON[p.path] ?? House;
        const current = path === p.path;
        return (
          <Link key={p.path} href={p.path} aria-current={current ? "page" : undefined} className={current ? "dock-item dock-item-active" : "dock-item"}>
            <Icon aria-hidden />
            <DockLabel>{p.nav?.short}</DockLabel>
          </Link>
        );
      })}
    </Dock>
  );
}
