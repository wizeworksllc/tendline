"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { signOut } from "@tendline/ui/auth";
import { isCurrent, placesFor, SIDEBAR_COOKIE, type Place, type PlaceAccess, type PlaceCounts } from "@/lib/places";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** What the server sends: the words, the agency and the person. Icons and handlers stay on this side. */
export interface PortalSidebarData {
  tenant: SidebarProps["tenant"];
  user: SidebarProps["user"];
  crisis?: SidebarProps["crisis"];
  /** The saved choice on this device, or null so the viewport decides (navigation.md §11). */
  collapsed: boolean | null;
  access: PlaceAccess;
  places: Record<Place, string>;
  /** PORTAL-03: a count on a place, with the words a screen reader hears after it ("1 to sign"). */
  counts: PlaceCounts;
  labels: SidebarProps["labels"];
}

/**
 * The portal's sidebar from 1024 px: the agency, Home, Documents, Goals for a
 * family, Shifts for a house manager, Training when a course is assigned, and Help, then the person. Under 1024 px the
 * portal dock takes its place. Sign out sits beside the person, as in the
 * staff app; on a phone it is on Help. The other language is at the end of
 * each page's heading.
 */
export function PortalSidebar({ data }: { data: PortalSidebarData }) {
  const path = usePathname();
  const from = useSearchParams().get("from");
  const [collapsed, setCollapsed] = useState(data.collapsed);

  // Kept on this device only: a cookie, so the server paints the right width first.
  const onCollapsedChange = useCallback((next: boolean) => {
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  }, []);

  const sections: SidebarProps["sections"] = [
    {
      id: "places",
      items: placesFor(data.access).map(({ href, key, icon }) => ({
        id: key,
        label: data.places[key],
        href,
        icon,
        current: isCurrent(href, path, from),
        ...(data.counts[key] ? { count: data.counts[key].count, countLabel: data.counts[key].label } : {}),
      })),
    },
  ];

  return (
    <AppSidebar
      tenant={data.tenant}
      sections={sections}
      user={data.user}
      crisis={data.crisis}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      phoneNav={false}
      poweredBy
      labels={data.labels}
      {...(data.labels.signOut ? { onSignOut: () => void signOut() } : {})}
      linkAs={Link}
    />
  );
}
