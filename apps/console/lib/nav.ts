// D-32: the console's places. Every operator sees all three; what each may do
// on them depends on their role, and the API decides that.
import { Building2, ChartColumn, Lock, type LucideIcon } from "@tendline/ui/icons";

export type NavId = "tenants" | "usage" | "breakGlass";

export interface NavEntry {
  id: NavId;
  href: string;
  icon: LucideIcon;
  req: string;
}

export const NAV: readonly NavEntry[] = [
  { id: "tenants", href: "/tenants", icon: Building2, req: "TEN-06" },
  { id: "usage", href: "/usage", icon: ChartColumn, req: "TEN-11" },
  { id: "breakGlass", href: "/break-glass", icon: Lock, req: "TEN-10" },
];

export const navEntry = (id: string) => NAV.find((e) => e.id === id);
