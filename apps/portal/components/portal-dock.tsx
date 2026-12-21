"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Badge, Dock, DockLabel, Indicator, IndicatorItem } from "@wizeworks/silicaui-react";
import { isCurrent, placesFor, type Place, type PlaceAccess, type PlaceCounts } from "@/lib/places";

/**
 * The phone's bottom tab bar on every screen. A screen with one main action
 * (sign, ask for a change) keeps it, with the action bar just above it (page
 * review P07). From 1024 px the sidebar holds the places instead. A count rides on its icon's corner, as in the
 * other apps' dock (PORTAL-03: plans to sign, on Documents).
 */
export function PortalDock({ labels, label, access, counts }: { labels: Record<Place, string>; label: string; access: PlaceAccess; counts: PlaceCounts }) {
  const path = usePathname();
  // A news or guide page lights the place it was opened from (?from=help).
  const from = useSearchParams().get("from");
  return (
    <Dock data-app-dock aria-label={label} className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
      {placesFor(access).map(({ href, key, icon: Icon }) => {
        const current = isCurrent(href, path, from);
        const n = counts[key]?.count ?? 0;
        const shown = n > 99 ? "99+" : String(n);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} className={current ? "dock-item dock-item-active" : "dock-item"}>
            {n > 0 ? (
              <Indicator>
                <IndicatorItem aria-hidden>
                  <Badge color="primary" size="xs">{shown}</Badge>
                </IndicatorItem>
                <Icon aria-hidden />
              </Indicator>
            ) : (
              <Icon aria-hidden />
            )}
            <DockLabel>
              {labels[key]}
              {n > 0 && <span className="sr-only">, {shown} {counts[key]!.label}</span>}
            </DockLabel>
          </Link>
        );
      })}
    </Dock>
  );
}
