"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { signOut } from "@tendline/ui/auth";
import { navEntry } from "@/lib/nav";

/** What the server sends: everything but icons and handlers, which cannot cross to the client. */
export interface SidebarData {
  tenant: SidebarProps["tenant"];
  sections: Array<{ id: string; label?: string; items: Array<{ id: string; label: string; href: string; countLabel?: string; count?: number }> }>;
  user: SidebarProps["user"];
  collapsed: boolean | null;
  labels: SidebarProps["labels"];
}

const ONE_YEAR = 60 * 60 * 24 * 365;

export function SidebarClient({ data }: { data: SidebarData }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(data.collapsed);

  // The collapse choice is kept on this device only: operators have no saved preferences.
  const onCollapsedChange = useCallback((next: boolean) => {
    setCollapsed(next);
    document.cookie = `tl_console_sidebar=${next ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  }, []);

  const sections: SidebarProps["sections"] = data.sections.map((s) => ({
    ...s,
    items: s.items.flatMap((item) => {
      const entry = navEntry(item.id);
      if (!entry) return [];
      return [{ ...item, icon: entry.icon, current: pathname === item.href || pathname.startsWith(`${item.href}/`) }];
    }),
  }));

  return (
    <AppSidebar
      tenant={data.tenant}
      sections={sections}
      user={data.user}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      poweredBy={false}
      labels={data.labels}
      linkAs={Link}
      onSignOut={() => void signOut()}
    />
  );
}
