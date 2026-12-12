"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dock, DockLabel } from "@wizeworks/silicaui-react";
import { isCurrent, PLACES } from "@/lib/places";
import { useWords } from "./lang";

/**
 * The bottom tab bar under 1024 px on every main screen. A task screen, such as a
 * session note, has its own footer action instead, so the dock steps aside
 * there. A crisis call keeps the dock, dimmed (components.md, CrisisFrame). From 1024 px the sidebar holds the places instead.
 */
export function FieldDock() {
  const path = usePathname();
  const { t } = useWords();
  if (path.startsWith("/visits/") || path.startsWith("/sessions/") || path.startsWith("/library/") || path === "/outbox") return null;
  return (
    <Dock data-app-dock aria-label={t.places.main} className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
      {PLACES.map(({ href, key, icon: Icon }) => {
        const label = t.places[key];
        const current = isCurrent(href, path);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} className={current ? "dock-item dock-item-active" : "dock-item"}>
            <Icon aria-hidden />
            <DockLabel>{label}</DockLabel>
          </Link>
        );
      })}
    </Dock>
  );
}
