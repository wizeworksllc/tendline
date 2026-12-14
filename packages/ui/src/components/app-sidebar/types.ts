import type { ElementType } from "react";
import type { LucideIcon } from "lucide-react";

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

export type PinnedClient = { id: string; initials: string; detail: string; href: string };

export type SidebarProps = {
  tenant: { name: string; initials: string; logoUrl?: string; switchable: boolean; href: string };
  sections: Array<{ id: string; label?: string; items: SidebarItem[] }>;
  pinned?: { label: string; items: PinnedClient[] };
  user: { name: string; role: string; initials: string; settingsHref?: string; settingsCurrent?: boolean };
  /** The user's saved choice; null until they make one, so the viewport decides (§11). */
  collapsed: boolean | null;
  onCollapsedChange: (collapsed: boolean) => void;
  onSearch?: () => void;
  /** Ends the session. The sign-out control shows only when this is given. */
  onSignOut?: () => void;
  poweredBy: boolean;
  /**
   * A live line above "you" in the footer, such as the consultant app's
   * sync state ("Everything sent", "3 waiting to send"). A link when href is given.
   */
  status?: { text: string; tone: "success" | "warning" | "error"; href?: string } | undefined;
  /**
   * False when the app draws its own phone navigation (the consultant app's
   * dock steps aside on task screens). Default true.
   */
  phoneNav?: boolean;
  labels: {
    nav: string;
    collapse: string;
    expand: string;
    search: string;
    switchAgency: string;
    settings: string;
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
