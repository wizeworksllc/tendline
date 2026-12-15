import { CalendarDays, CircleHelp, FileText, GraduationCap, House, type LucideIcon } from "@tendline/ui/icons";

export type Place = "home" | "documents" | "shifts" | "training" | "help";

/**
 * The portal's places, for the phone dock and the sidebar. Shifts shows only to a house manager, who keeps
 * the roster, and Training only to someone with a course or a house manager, whose staff's training is there (PORTAL-04).
 */
export const PLACES: { href: string; key: Place; icon: LucideIcon }[] = [
  { href: "/", key: "home", icon: House },
  { href: "/documents", key: "documents", icon: FileText },
  { href: "/shifts", key: "shifts", icon: CalendarDays },
  { href: "/training", key: "training", icon: GraduationCap },
  { href: "/help", key: "help", icon: CircleHelp },
];

/** The sidebar's folded or open choice on this device. */
export const SIDEBAR_COOKIE = "tl_sidebar";

/** What decides which places a person sees. */
export interface PlaceAccess {
  training: boolean;
  houseManager: boolean;
}

export const placesFor = ({ training, houseManager }: PlaceAccess) =>
  PLACES.filter((p) => (p.key === "training" ? training || houseManager : p.key === "shifts" ? houseManager : true));

/**
 * Where a news or guide page was opened from: `?from=help` names one of the places, Documents when it names none.
 * Only a place's own address comes back, never one from the query, so the way back cannot leave the portal.
 */
export const openedFrom = (from: string | null | undefined) => PLACES.find((p) => p.key === from) ?? PLACES.find((p) => p.key === "documents")!;

/** A news or guide page keeps the place it was opened from lit (Documents unless it says otherwise). */
export const isCurrent = (href: string, path: string, from?: string | null) =>
  path.startsWith("/library") ? href === openedFrom(from).href : href === "/" ? path === "/" : path.startsWith(href);
