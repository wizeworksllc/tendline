"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, Dock, DockLabel, Indicator, IndicatorItem } from "@wizeworks/silicaui-react";
import { dockShows, isCurrent, PLACES } from "@/lib/places";
import { useWords } from "./lang";

/**
 * The bottom tab bar under 1024 px on every main screen. A task screen, such as a
 * session note, has its own footer action instead, so the dock steps aside
 * there (dockShows). A crisis call keeps the dock, dimmed (components.md, CrisisFrame). From 1024 px the sidebar holds the places instead.
 */
export function FieldDock({ unread = 0 }: { unread?: number }) {
  const path = usePathname();
  const { t } = useWords();
  if (!dockShows(path)) return null;
  return (
    <Dock data-app-dock aria-label={t.places.main} className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
      {PLACES.map(({ href, key, icon: Icon }) => {
        const label = t.places[key];
        const current = isCurrent(href, path);
        // MSG-03: the unread count on Chat, as the staff dock shows its counts.
        const count = key === "chat" ? unread : 0;
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined} className={current ? "dock-item dock-item-active" : "dock-item"}>
            {count ? (
              <Indicator>
                <IndicatorItem aria-hidden>
                  <Badge color="primary" size="xs">{count > 99 ? "99+" : count}</Badge>
                </IndicatorItem>
                <Icon aria-hidden />
              </Indicator>
            ) : (
              <Icon aria-hidden />
            )}
            <DockLabel>
              {label}
              {count ? <span className="sr-only">, {t.places.unread(count)}</span> : null}
            </DockLabel>
          </Link>
        );
      })}
    </Dock>
  );
}
