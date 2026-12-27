import type { StaffWords } from "@tendline/i18n";
import type { SortColumn } from "@tendline/ui/list-sort";

/** D-159: what the staff accounts and the portal users can be sorted by. Both start with the name. */
export const USER_SORTS = ["name", "active"] as const; // slop-ok: the columns of this one table
export type UserSort = (typeof USER_SORTS)[number];
export const PORTAL_SORTS = ["name", "language", "active"] as const; // slop-ok: the columns of this one table
export type PortalSort = (typeof PORTAL_SORTS)[number];
export const USER_SORT_START = "name";

export function userColumns(t: StaffWords): Record<UserSort, SortColumn<UserSort>> {
  const w = t.settings.users;
  return { name: { key: "name", label: w.person, holds: "text" }, active: { key: "active", label: w.lastActive, holds: "date" } };
}
export function portalColumns(t: StaffWords): Record<PortalSort, SortColumn<PortalSort>> {
  return { ...userColumns(t), language: { key: "language", label: t.settings.users.portal.language, holds: "text" } };
}
