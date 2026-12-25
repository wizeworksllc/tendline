"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppSidebar, type SidebarProps } from "@tendline/ui/app-sidebar";
import { signOut } from "@tendline/ui/auth";
import { Building2, CalendarCheck, Clock, IdCard, Landmark, Languages, Megaphone, Settings2, ShieldCheck, type LucideIcon } from "@tendline/ui/icons";
import { SearchPalette, type PalettePlace, type PaletteRecord, type SearchPaletteProps } from "@tendline/ui/search-palette";
import { WhatsNewToast } from "@tendline/ui/whats-new";
import { whatsNewWords } from "@tendline/i18n";
import { searchRecords, type FoundRecord } from "@/app/search-actions";
import type { FieldLive } from "@/lib/live";
import { DOCK, dockShows, isCurrent, PLACES, SIDEBAR_COOKIE, type PlaceCount, type PlaceSection } from "@/lib/places";
import { useWords } from "./lang";
import { usePageAddress } from "./page-behind";
import { useSyncStatus } from "./outbox-sync";
import { useSearch } from "./search";

const ONE_YEAR = 60 * 60 * 24 * 365;
const MINUTE = 60_000;

/** D-104: the icons of the pages about the person, by id. */
const YOU_ICONS: Record<string, LucideIcon> = { profile: IdCard, hours: Clock, language: Languages, security: ShieldCheck, calendar: CalendarCheck, whatsNew: Megaphone };

/** What the server sends: the words, the agency and the person. Icons and handlers stay on this side. */
export interface FieldSidebarData {
  tenant: SidebarProps["tenant"];
  user: Omit<SidebarProps["user"], "settingsCurrent" | "menu"> & { menu: Array<{ id: string; label: string; href: string }> };
  /** The saved choice on this device, or null so the viewport decides (navigation.md §11). */
  collapsed: boolean | null;
  sections: { id: PlaceSection; label?: string; items: { id: string; label: string; dockLabel?: string; countLabel?: string }[] }[];
  live: FieldLive;
  labels: SidebarProps["labels"];
  palette: SearchPaletteProps["labels"];
}

/** A place in the search palette shows its icon; a person shows their initials. Outside the component, so it never changes. */
async function loadRecords(): Promise<PaletteRecord[]> {
  const found = await searchRecords();
  return found.map(({ kind, ...r }: FoundRecord) => (kind === "center" ? { ...r, icon: Landmark } : kind === "partner" ? { ...r, icon: Building2 } : r));
}

/** The counts and status lines, asked for again on each move to another page and when the app comes back to the front. */
function useLive(first: FieldLive, path: string): FieldLive & { minutes: number } {
  const [live, setLive] = useState({ data: first, at: 0 });
  const [now, setNow] = useState(0);

  // A page that saved something draws the layout again, with the new numbers.
  useEffect(() => setLive({ data: first, at: Date.now() }), [first]);

  useEffect(() => {
    let on = true;
    const read = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      fetch("/live", { headers: { accept: "application/json" } })
        .then(async (res) => (res.ok && !res.redirected ? ((await res.json()) as FieldLive) : null))
        .then((data) => on && data && setLive({ data, at: Date.now() }))
        // slop-ok: with no signal the numbers stay as they were; the sync card says the app is offline.
        .catch(() => undefined);
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => {
      on = false;
      document.removeEventListener("visibilitychange", read);
    };
  }, [path]);

  const running = live.data.underWay;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), MINUTE / 2);
    return () => clearInterval(timer);
  }, [running]);

  const since = live.at && now > live.at ? Math.floor((now - live.at) / MINUTE) : 0;
  return { ...live.data, minutes: (running?.minutes ?? 0) + since };
}

/**
 * The consultant app's navigation (navigation.md §4, §11; D-91): the sidebar
 * from 1024 px; under it the phone dock (Today, Individuals, Crisis, Chat) and
 * More with every other place. Each page draws its own top bar on a phone, and
 * a task screen's footer action takes the dock's place. Ctrl K, the search
 * button and the phone's search icon all open the same palette (PLAT-05).
 */
export function FieldSidebar({ data }: { data: FieldSidebarData }) {
  const path = usePathname();
  // The page behind an open panel or modal keeps its place marked (D-152).
  const page = usePageAddress().path;
  const router = useRouter();
  const { f, lang } = useWords();
  const sync = useSyncStatus();
  const search = useSearch();
  const live = useLive(data.live, path);
  const [collapsed, setCollapsed] = useState(data.collapsed);

  // The choice is kept on this device only: a cookie, so the server paints the right width first.
  const onCollapsedChange = useCallback((next: boolean) => {
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  }, []);

  const statusOf = (id: string): string | null =>
    id === "today" && live.underWay ? `${live.underWay.label}, ${f.duration(live.minutes)}` : id === "crisis" ? live.onCall : null;

  const sections: SidebarProps["sections"] = data.sections.map((s) => ({
    id: s.id,
    ...(s.label ? { label: s.label } : {}),
    items: s.items.flatMap(({ id, label, dockLabel, countLabel }) => {
      const place = PLACES.find((p) => p.id === id);
      if (!place) return [];
      const key: PlaceCount | undefined = place.count?.key;
      const text = statusOf(id);
      return [
        {
          id,
          label,
          href: place.href,
          icon: place.icon,
          current: isCurrent(place, page),
          ...(dockLabel ? { dockLabel } : {}),
          ...(key ? { count: live.counts[key] } : {}),
          ...(countLabel ? { countLabel } : {}),
          ...(text ? { status: { text, tone: "success" as const } } : {}),
        },
      ];
    }),
  }));

  // D-104: the pages about the person, in the menu on their name and found by typing.
  // REL-18: What's new is last, under a line, with the changes the person has not read.
  const news = live.whatsNew;
  const menu = data.user.menu.map((m) => ({
    ...m,
    icon: YOU_ICONS[m.id] ?? Settings2,
    current: path === m.href,
    ...(m.id === "whatsNew" ? { divided: true, ...(news ? { count: news.count, countLabel: whatsNewWords(lang).countLabel } : {}) } : {}),
  }));
  const pages = useMemo(() => ({ label: data.labels.you ?? data.labels.settings, items: data.user.menu.map((m) => ({ ...m, icon: YOU_ICONS[m.id] ?? Settings2 })) }), [data]);
  // The palette opens on the sidebar's places, in its order, then Settings.
  const places = useMemo<PalettePlace[]>(
    () => [
      ...data.sections.flatMap((s) =>
        s.items.flatMap(({ id, label }) => {
          const place = PLACES.find((p) => p.id === id);
          return place ? [{ id, label, href: place.href, icon: place.icon }] : [];
        }),
      ),
      ...(data.user.settingsHref ? [{ id: "settings", label: data.labels.settings, href: data.user.settingsHref, icon: Settings2 }] : []),
    ],
    [data],
  );
  const go = useCallback((href: string) => router.push(href), [router]);
  const seeChanges = useCallback(() => go("/whats-new"), [go]);

  return (
    <>
      {/* Never over a crisis call or a visit under way. */}
      <WhatsNewToast news={news} lang={lang} quiet={!dockShows(path) || path === "/whats-new"} onSee={seeChanges} />
      <SearchPalette open={search.open} onOpenChange={search.setOpen} places={places} pages={pages} loadRecords={loadRecords} onGo={go} labels={data.palette} />
      <AppSidebar
        tenant={data.tenant}
        sections={sections}
        user={{ ...data.user, menu }}
        collapsed={collapsed}
        onCollapsedChange={onCollapsedChange}
        status={sync ?? undefined}
        dock={DOCK}
        phoneBar={false}
        phoneDock={dockShows(path)}
        poweredBy
        labels={data.labels}
        onSearch={() => search.setOpen(true)}
        {...(data.labels.signOut ? { onSignOut: () => void signOut() } : {})}
        linkAs={Link}
      />
    </>
  );
}
