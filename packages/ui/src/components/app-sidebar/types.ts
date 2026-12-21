import type { ElementType } from "react";
import type { LucideIcon } from "lucide-react";
import type { SyncStatus } from "../sync-card/sync-card";

// Props for AppSidebar (docs/07-standards/navigation.md §2).

export type SidebarItem = {
  id: string;
  label: string;
  /** The phone dock's label when the full one would not fit on one line; the More sheet and sidebar keep label. */
  dockLabel?: string;
  href: string;
  icon: LucideIcon;
  current: boolean;
  count?: number;
  /** Words added to the accessible name with the count, e.g. "4 need review". */
  countLabel?: string;
  status?: { text: string; tone: "success" };
};

/** D-104: a page about the person, in the menu on their name. */
export type YouItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  current?: boolean;
  /** REL-18: something new behind it. The person's picture shows a dot while any item has one. */
  count?: number;
  /** Words added to the accessible name with the count, e.g. "4 not read". */
  countLabel?: string;
  /** A line above it, for an item that is not about the person. */
  divided?: boolean;
};

export type PinnedClient = { id: string; initials: string; detail: string; href: string };

/** The portal's crisis line card: "Crisis line", "(559) 555-0100", "Any time, day or night", a tel: link and its spoken name. */
export type CrisisLine = { title: string; number: string; note: string; href: string; label: string };

export type SidebarProps = {
  tenant: { name: string; initials: string; logoUrl?: string; switchable: boolean; href: string };
  sections: Array<{ id: string; label?: string; items: SidebarItem[] }>;
  pinned?: { label: string; items: PinnedClient[] };
  user: {
    name: string;
    role: string;
    initials: string;
    /** The agency's settings. Left out for someone who may open none. */
    settingsHref?: string;
    settingsCurrent?: boolean;
    /** D-104: the pages about the person (profile, language, calendar), in the menu on their name. */
    menu?: YouItem[];
  };
  /** The user's saved choice; null until they make one, so the viewport decides (§11). */
  collapsed: boolean | null;
  onCollapsedChange: (collapsed: boolean) => void;
  onSearch?: () => void;
  /** Ends the session. The sign-out control shows only when this is given. */
  onSignOut?: () => void;
  poweredBy: boolean;
  /**
   * The consultant app's sync card above "you" in the footer (`SyncCard`,
   * D-66): its state, title ("All sent", "2 waiting to send"), second line
   * ("Last sent 11:42 AM"), the icon's accessible name, the count saved on
   * the device and the outbox link. In the rail only the icon shows, with
   * the label as its name and tooltip. Other apps leave it out.
   */
  status?: SyncStatus | undefined;
  /** The portal's crisis line above "you" (`CrisisCard`); in the rail its icon alone. Other apps leave it out. */
  crisis?: CrisisLine | undefined;
  /** False when the app draws its own phone navigation. Default true. */
  phoneNav?: boolean;
  /** The ids the phone dock holds, in order, at most 4; the rest go in More. Default: the first 4 places. */
  dock?: string[];
  /** False when each page draws its own top bar on a phone (the consultant app). Default true. */
  phoneBar?: boolean;
  /** False on a task screen whose own footer action takes the dock's place (the consultant app). Default true. */
  phoneDock?: boolean;
  labels: {
    nav: string;
    collapse: string;
    expand: string;
    search: string;
    switchAgency: string;
    settings: string;
    /** The heading of the menu on the person's name, e.g. "Your settings". */
    you?: string;
    signOut?: string;
    /** The words before the Tendline logo, e.g. "Powered by". The brand name is never translated. */
    poweredBy: string;
    /** The close button on the phone More sheet. */
    close: string;
    /** The phone dock's last item, which opens everything else. */
    more: string;
  };
  /** The app's link component (Next's Link in apps/staff). Defaults to a plain <a>. */
  linkAs?: ElementType;
};
