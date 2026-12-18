import { CalendarDays, MessagesSquare, PhoneCall, UserRound, Users, type LucideIcon } from "@tendline/ui/icons";

/** The consultant app's places, for the phone dock and the wide-screen header. Their words are t.places[key]. */
export const PLACES: { href: string; key: "today" | "clients" | "crisis" | "chat" | "me"; icon: LucideIcon }[] = [
  { href: "/", key: "today", icon: CalendarDays },
  { href: "/individuals", key: "clients", icon: Users },
  { href: "/crisis", key: "crisis", icon: PhoneCall },
  // MSG-01, MSG-03: team messages, with the unread count on the dock and in the sidebar.
  { href: "/conversations", key: "chat", icon: MessagesSquare },
  { href: "/me", key: "me", icon: UserRound },
];

/** My tasks, My training, Notices, News and Other work (TIME-01) open from Me, so Me stays lit there. */
export const isCurrent = (href: string, path: string) =>
  href === "/" ? path === "/" : path.startsWith(href) || (href === "/me" && (path.startsWith("/tasks") || path.startsWith("/incidents") || path.startsWith("/training") || path.startsWith("/notifications") || path.startsWith("/library") || path.startsWith("/time")));

/**
 * Under 1024 px the dock shows everywhere but on task screens (a visit, a
 * session, the outbox), which have a footer action in its place. A News and
 * library article keeps the dock; its confirm footer sits above it.
 */
/** Waiting to send keeps the dock (PLAT-08): it is a list to look at, and Send now sits just above the dock. */
export const dockShows = (path: string) => !(path.startsWith("/visits/") || path.startsWith("/sessions/"));

/** The sidebar collapse choice on this device (navigation.md §7): 1 collapsed, 0 expanded. */
export const SIDEBAR_COOKIE = "tl_sidebar";
