"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dock, DockLabel } from "@wizeworks/silicaui-react";
import { Briefcase, House, Newspaper, PhoneCall, Users, type LucideIcon } from "@tendline/ui/icons";

export interface DockPlace {
  href: string;
  label: string;
  icon: "home" | "services" | "about" | "resources" | "contact";
}

const ICON: Record<DockPlace["icon"], LucideIcon> = { home: House, services: Briefcase, about: Users, resources: Newspaper, contact: PhoneCall };

/**
 * NAV-11, WEB-02: under 768 px the site's places sit in a dock at the bottom
 * of the screen, in thumb reach, never behind a menu button. The header keeps
 * the logo, the language and the referral button.
 */
export function SiteDock({ places, label }: { places: DockPlace[]; label: string }) {
  const path = usePathname();
  return (
    <Dock data-app-dock aria-label={label} className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300 md:hidden">
      {places.map((p) => {
        const Icon = ICON[p.icon];
        // A section of the home page (/#services) is a place on the home page, not the page itself.
        const current = p.href.includes("#") ? false : p.href === "/" ? path === "/" : path.startsWith(p.href);
        return (
          <Link key={p.href} href={p.href} aria-current={current ? "page" : undefined} className={current ? "dock-item dock-item-active" : "dock-item"}>
            <Icon aria-hidden />
            <DockLabel>{p.label}</DockLabel>
          </Link>
        );
      })}
    </Dock>
  );
}
