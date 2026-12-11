import { CircleHelp, FileText, GraduationCap, House, type LucideIcon } from "@tendline/ui/icons";

export type Place = "home" | "documents" | "training" | "help";

/** The portal's places, for the phone dock and the wide-screen header. Training shows only to someone with a course (PORTAL-04). */
export const PLACES: { href: string; key: Place; icon: LucideIcon }[] = [
  { href: "/", key: "home", icon: House },
  { href: "/documents", key: "documents", icon: FileText },
  { href: "/training", key: "training", icon: GraduationCap },
  { href: "/help", key: "help", icon: CircleHelp },
];

/** The sidebar's folded or open choice on this device. */
export const SIDEBAR_COOKIE = "tl_sidebar";

export const placesFor = (training: boolean) => PLACES.filter((p) => training || p.key !== "training");

/** A news or library page opens from Documents, so Documents stays lit there. */
export const isCurrent = (href: string, path: string) =>
  href === "/" ? path === "/" : path.startsWith(href) || (href === "/documents" && path.startsWith("/library"));
