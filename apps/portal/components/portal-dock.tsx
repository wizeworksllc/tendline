"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Dock, DockLabel } from "@wizeworks/silicaui-react";
import { isCurrent, placesFor, type Place, type PlaceAccess } from "@/lib/places";

/**
 * The phone's bottom tab bar on every screen. A screen with one main action
 * (sign, ask for a change) keeps it, with the action bar just above it (page
 * review P07). From 1024 px the sidebar holds the places instead.
 */
export function PortalDock({ labels, label, access }: { labels: Record<Place, string>; label: string; access: PlaceAccess }) {
  const path = usePathname();
  // A news or guide page lights the place it was opened from (?from=help).
  const from = useSearchParams().get("from");
  return (
    <Dock data-app-dock aria-label={label} className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
      {placesFor(access).map(({ href, key, icon: Icon }) => {
        const current = isCurrent(href, path, from);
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
