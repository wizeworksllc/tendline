import type { WebsiteSettings } from "@tendline/contracts";
import { api } from "@/lib/api";

/** WEB-07: the footer details only the Website page sets. */
export async function getWebsite(): Promise<WebsiteSettings> {
  const res = await api("/settings/website");
  if (!res.ok) throw new Error(`GET /settings/website failed with ${res.status}`);
  return (await res.json()) as WebsiteSettings;
}
