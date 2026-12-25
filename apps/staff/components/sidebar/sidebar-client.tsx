"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePageAddress } from "@/components/page-behind";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { signOut } from "@tendline/ui/auth";
import { CalendarCheck, IdCard, Languages, Megaphone, PanelLeft, Plus, Settings2, type LucideIcon } from "@tendline/ui/icons";
import { WhatsNewToast } from "@tendline/ui/whats-new";
import type { WhatsNewCount } from "@tendline/contracts";
import type { Lang } from "@tendline/i18n";
import { SearchPalette, type PalettePage, type PalettePlace, type SearchPaletteProps } from "@tendline/ui/search-palette";
import { saveCollapsed } from "@/app/me-actions";
import { searchRecords } from "@/app/search-actions";
import { navEntry } from "@/lib/nav";

/** What the server sends: everything but icons and handlers, which cannot cross to the client. */
export interface SidebarData {
  tenant: SidebarProps["tenant"];
  sections: Array<{ id: string; label?: string; items: Array<{ id: string; label: string; href: string; countLabel?: string; count?: number; status?: { text: string; tone: "success" } }> }>;
  user: Omit<SidebarProps["user"], "settingsCurrent" | "menu"> & { menu: Array<{ id: string; label: string; href: string; count?: number; countLabel?: string; divided?: boolean }> };
  /** REL-18: changes this person has not read, for the toast after a release. */
  news: WhatsNewCount | null;
  lang: Lang;
  collapsed: boolean | null;
  /** True when this device has no cookie yet but the account has a choice: write the cookie so the next paint is right. */
  syncCookie: boolean;
  pinned: NonNullable<SidebarProps["pinned"]> | null;
  labels: SidebarProps["labels"];
  palette: SearchPaletteProps["labels"];
  /** D-147: what the palette can do, such as "Add service". */
  actions: { label: string; items: Array<Omit<PalettePage, "icon">> };
  /** D-147: a second line and more words for a place, by its id. */
  places: Record<string, { text: string; find: string }>;
  /** D-104: the settings pages the palette finds by typing. */
  pages: { label: string; items: Array<Omit<PalettePage, "icon">> };
}

/** D-104: the icons of the pages about the person, by slug. */
const YOU_ICONS: Record<string, LucideIcon> = { profile: IdCard, language: Languages, sidebar: PanelLeft, calendar: CalendarCheck, whatsNew: Megaphone };

const ONE_YEAR = 60 * 60 * 24 * 365;

/** NAV-05: the collapse choice for this device, read by the server on the next request. */
function writeCookie(collapsed: boolean) {
  document.cookie = `tl_sidebar=${collapsed ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

export function SidebarClient({ data }: { data: SidebarData }) {
  const now = usePathname();
  // The page behind an open panel or modal keeps its place marked (D-152).
  const pathname = usePageAddress().path;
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
          const more = data.places[id];
          return entry ? [{ id, label, href, icon: entry.icon, ...(more ? { description: more.text, keywords: [more.find] } : {}) }] : [];
        }),
      ),
      ...(data.user.settingsHref ? [{ id: "settings", label: data.labels.settings, href: data.user.settingsHref, icon: Settings2 }] : []),
    ],
    [data],
  );
  const go = useCallback((href: string) => router.push(href), [router]);
  const pages = useMemo(() => ({ label: data.pages.label, items: data.pages.items.map((p) => ({ ...p, icon: YOU_ICONS[p.id] ?? Settings2 })) }), [data.pages]);
  const actions = useMemo(() => ({ label: data.actions.label, items: data.actions.items.map((a) => ({ ...a, icon: Plus })) }), [data.actions]);
  const menu = data.user.menu.map((m) => ({ ...m, icon: YOU_ICONS[m.id] ?? Settings2, current: pathname === m.href }));
  const seeChanges = useCallback(() => go("/whats-new"), [go]);
  const mineOpen = data.user.menu.some((m) => pathname === m.href);

  return (
    <>
      {/* Never over a crisis call being logged. */}
      <WhatsNewToast news={data.news} lang={data.lang} quiet={now.startsWith("/crisis/new") || now === "/whats-new"} onSee={seeChanges} />
      <SearchPalette
        open={searching}
        onOpenChange={setSearching}
        places={places}
        actions={actions}
        pages={pages}
        loadRecords={searchRecords}
        onGo={go}
        labels={data.palette}
      />
      <AppSidebar
        tenant={data.tenant}
        sections={sections}
        user={{ ...data.user, menu, settingsCurrent: pathname.startsWith("/settings") && !mineOpen }}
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
