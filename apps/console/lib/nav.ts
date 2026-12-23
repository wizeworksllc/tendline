// D-32: the console's places. Every operator sees all of them; what each may do
// on them depends on their role, and the API decides that.
import { Building2, ChartColumn, GraduationCap, House, Inbox, Lock, Megaphone, ScrollText, type LucideIcon } from "@tendline/ui/icons";

export type NavId = "home" | "tenants" | "training" | "walkthroughs" | "usage" | "breakGlass" | "releases" | "auditLog";

export interface NavEntry {
  id: NavId;
  href: string;
  icon: LucideIcon;
  req: string;
}

export const NAV: readonly NavEntry[] = [
  // D-132: Today, the console's home: what needs an operator now.
  { id: "home", href: "/", icon: House, req: "TEN-06" },
  { id: "tenants", href: "/tenants", icon: Building2, req: "TEN-06" },
  { id: "training", href: "/training", icon: GraduationCap, req: "LMS-10" },
  { id: "walkthroughs", href: "/walkthroughs", icon: Inbox, req: "MKT-07" },
  { id: "usage", href: "/usage", icon: ChartColumn, req: "TEN-11" },
  { id: "breakGlass", href: "/break-glass", icon: Lock, req: "TEN-10" },
  { id: "releases", href: "/releases", icon: Megaphone, req: "REL-17" },
  { id: "auditLog", href: "/audit-log", icon: ScrollText, req: "TEN-06" },
];

export const navEntry = (id: string) => NAV.find((e) => e.id === id);
