import type { StaffList, WebsiteSettings } from "@tendline/contracts";
import { api } from "@/lib/api";

/** WEB-07: the footer details only the Website page sets. */
export async function getWebsite(): Promise<WebsiteSettings> {
  const res = await api("/settings/website");
  if (!res.ok) throw new Error(`GET /settings/website failed with ${res.status}`);
  return (await res.json()) as WebsiteSettings;
}

/** WEB-09: every active staff member, to pick who to show on the website. No page: the whole list. */
export async function getActiveStaff(): Promise<{ id: string; name: string; title: string }[]> {
  const res = await api("/staff?status=active");
  if (!res.ok) throw new Error(`GET /staff failed with ${res.status}`);
  return ((await res.json()) as StaffList).items.map((p) => ({ id: p.id, name: p.name, title: p.title }));
}
