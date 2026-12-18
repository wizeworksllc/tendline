"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { signOut } from "@tendline/ui/auth";
import { isCurrent, PLACES, SIDEBAR_COOKIE } from "@/lib/places";
import { useSyncStatus } from "./outbox-sync";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** What the server sends: the words, the agency and the person. Icons and handlers stay on this side. */
export interface FieldSidebarData {
  tenant: SidebarProps["tenant"];
  user: SidebarProps["user"];
  /** The saved choice on this device, or null so the viewport decides (navigation.md §11). */
  collapsed: boolean | null;
  places: Record<(typeof PLACES)[number]["key"], string>;
  /** MSG-03: unread team messages, shown on Chat. */
  unread: number;
  unreadLabel: string;
  labels: SidebarProps["labels"];
}

/**
 * The consultant app's sidebar from 1024 px: the agency, Today, Crisis line
 * and Me, then the sync card and the person. Under 1024 px the field dock
 * takes its place, so the shared phone navigation is off. Sign out sits beside
 * the person, as in the other apps (PLAT-01); what waits to send stays sealed
 * on the device and sends after the next sign-in. Me keeps its own button.
 */
export function FieldSidebar({ data }: { data: FieldSidebarData }) {
  const path = usePathname();
  const status = useSyncStatus();
  const [collapsed, setCollapsed] = useState(data.collapsed);

  // The choice is kept on this device only: a cookie, so the server paints the right width first.
  const onCollapsedChange = useCallback((next: boolean) => {
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  }, []);

  const sections: SidebarProps["sections"] = [
    {
      id: "places",
      items: PLACES.map(({ href, key, icon }) => ({
        id: key,
        label: data.places[key],
        href,
        icon,
        current: isCurrent(href, path),
        ...(key === "chat" && data.unread ? { count: data.unread, countLabel: data.unreadLabel } : {}),
      })),
    },
  ];

  return (
    <AppSidebar
      tenant={data.tenant}
      sections={sections}
      user={data.user}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      status={status ?? undefined}
      phoneNav={false}
      poweredBy
      labels={data.labels}
      {...(data.labels.signOut ? { onSignOut: () => void signOut() } : {})}
      linkAs={Link}
    />
  );
}
