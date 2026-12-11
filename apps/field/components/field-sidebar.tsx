"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { isCurrent, PLACES, SIDEBAR_COOKIE } from "@/lib/places";
import { syncLine, useSync } from "./outbox-sync";
import { useWords } from "./lang";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** What the server sends: the words, the agency and the person. Icons and handlers stay on this side. */
export interface FieldSidebarData {
  tenant: SidebarProps["tenant"];
  user: SidebarProps["user"];
  /** The saved choice on this device, or null so the viewport decides (navigation.md §11). */
  collapsed: boolean | null;
  places: Record<(typeof PLACES)[number]["key"], string>;
  labels: SidebarProps["labels"];
}

/**
 * The consultant app's sidebar from 1024 px: the agency, Today, Crisis line
 * and Me, then the sync state and the person. Under 1024 px the field dock
 * takes its place, so the shared phone navigation is off. Sign-out stays on
 * Me, where it warns about items still waiting to send.
 */
export function FieldSidebar({ data }: { data: FieldSidebarData }) {
  const path = usePathname();
  const { t } = useWords();
  const sync = useSync();
  const [collapsed, setCollapsed] = useState(data.collapsed);

  // The choice is kept on this device only: a cookie, so the server paints the right width first.
  const onCollapsedChange = useCallback((next: boolean) => {
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  }, []);

  const sections: SidebarProps["sections"] = [
    {
      id: "places",
      items: PLACES.map(({ href, key, icon }) => ({ id: key, label: data.places[key], href, icon, current: isCurrent(href, path) })),
    },
  ];

  return (
    <AppSidebar
      tenant={data.tenant}
      sections={sections}
      user={data.user}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      status={sync.entries ? syncLine(sync, t.outbox.sync) : undefined}
      phoneNav={false}
      poweredBy
      labels={data.labels}
      linkAs={Link}
    />
  );
}
