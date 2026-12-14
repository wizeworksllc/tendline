"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dock, DockLabel } from "@wizeworks/silicaui-react";
import { isCurrent, placesFor, type Place } from "@/lib/places";

/**
 * The phone's bottom tab bar on every screen. A screen with one main action
 * (sign, ask for a change) keeps it, with the action bar just above it (page
 * review P07). From 1024 px the sidebar holds the places instead.
 */
export function PortalDock({ labels, label, training }: { labels: Record<Place, string>; label: string; training: boolean }) {
  const path = usePathname();
  return (
    <Dock data-app-dock aria-label={label} className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
      {placesFor(training).map(({ href, key, icon: Icon }) => {
        const current = isCurrent(href, path);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} className={current ? "dock-item dock-item-active" : "dock-item"}>
            <Icon aria-hidden />
            <DockLabel>{labels[key]}</DockLabel>
          </Link>
        );
      })}
    </Dock>
  );
}
