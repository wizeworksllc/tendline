"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { signOut } from "@tendline/ui/auth";
import { Settings2 } from "@tendline/ui/icons";
import { SearchPalette, type PalettePlace, type SearchPaletteProps } from "@tendline/ui/search-palette";
import { saveCollapsed } from "@/app/me-actions";
import { searchRecords } from "@/app/search-actions";
import { navEntry } from "@/lib/nav";

/** What the server sends: everything but icons and handlers, which cannot cross to the client. */
export interface SidebarData {
  tenant: SidebarProps["tenant"];
  sections: Array<{ id: string; label?: string; items: Array<{ id: string; label: string; href: string; countLabel?: string; count?: number; status?: { text: string; tone: "success" } }> }>;
  user: Omit<SidebarProps["user"], "settingsCurrent">;
  collapsed: boolean | null;
  /** True when this device has no cookie yet but the account has a choice: write the cookie so the next paint is right. */
  syncCookie: boolean;
  pinned: NonNullable<SidebarProps["pinned"]> | null;
  labels: SidebarProps["labels"];
  palette: SearchPaletteProps["labels"];
}

const ONE_YEAR = 60 * 60 * 24 * 365;

/** NAV-05: the collapse choice for this device, read by the server on the next request. */
function writeCookie(collapsed: boolean) {
  document.cookie = `tl_sidebar=${collapsed ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

export function SidebarClient({ data }: { data: SidebarData }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(data.collapsed);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (data.syncCookie && data.collapsed !== null) writeCookie(data.collapsed);
  }, [data.syncCookie, data.collapsed]);

  // NAV-05: the cookie paints this device at once; the account keeps the choice for the others.
  const onCollapsedChange = useCallback((next: boolean) => {
    setCollapsed(next);
    writeCookie(next);
    void saveCollapsed(next).catch(() => undefined);
  }, []);

  const sections: SidebarProps["sections"] = data.sections.map((s) => ({
    ...s,
    items: s.items.flatMap((item) => {
      const entry = navEntry(item.id);
      if (!entry) return [];
      const area = entry.area ?? item.href;
      return [{ ...item, icon: entry.icon, current: pathname === area || pathname.startsWith(`${area}/`) }];
    }),
  }));

  // The palette's pages: the sidebar's places, in sidebar order, then Settings.
  const places = useMemo<PalettePlace[]>(
    () => [
      ...data.sections.flatMap((s) =>
        s.items.flatMap(({ id, label, href }) => {
          const entry = navEntry(id);
          return entry ? [{ id, label, href, icon: entry.icon }] : [];
        }),
      ),
      ...(data.user.settingsHref ? [{ id: "settings", label: data.labels.settings, href: data.user.settingsHref, icon: Settings2 }] : []),
    ],
    [data],
  );
  const go = useCallback((href: string) => router.push(href), [router]);

  return (
    <>
      <SearchPalette
        open={searching}
        onOpenChange={setSearching}
        places={places}
        loadRecords={searchRecords}
        onGo={go}
        labels={data.palette}
      />
      <AppSidebar
        tenant={data.tenant}
        sections={sections}
        user={{ ...data.user, settingsCurrent: pathname.startsWith("/settings") }}
        {...(data.pinned ? { pinned: data.pinned } : {})}
        collapsed={collapsed}
        onCollapsedChange={onCollapsedChange}
        poweredBy
        labels={data.labels}
        linkAs={Link}
        onSearch={() => setSearching(true)}
        {...(data.labels.signOut ? { onSignOut: () => void signOut() } : {})}
      />
    </>
  );
}
